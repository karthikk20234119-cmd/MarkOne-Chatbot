from flask import Flask, request, jsonify, render_template, Response
from flask_cors import CORS
import requests
import os
import fitz  # PyMuPDF
import re
import json
import unicodedata
from dotenv import load_dotenv
from urllib.parse import urlparse

# 🔄 Load environment variables
load_dotenv()

app = Flask(__name__, static_url_path='/static')
CORS(app)

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
API_BASE_URL = "https://openrouter.ai/api/v1"

# Load prompts configuration
def load_prompts_config():
    config_path = os.path.join(os.path.dirname(__file__), 'prompts.json')
    with open(config_path, 'r', encoding='utf-8') as f:
        return json.load(f)

PROMPTS_CONFIG = load_prompts_config()

# In-memory conversation storage (per session - simple approach)
conversations = {}
uploaded_pdf_text = ""  # Store uploaded PDF text globally

# Available models with fallback order
MODELS = PROMPTS_CONFIG.get("models", [
    {"id": "openai/gpt-oss-20b:free", "name": "GPT-OSS 20B"},
    {"id": "tngtech/deepseek-r1t2-chimera:free", "name": "DeepSeek Chimera"},
    {"id": "google/gemma-3n-e4b-it:free", "name": "Gemma 3N"}
])

DEFAULT_MODEL = MODELS[0]["id"] if MODELS else "google/gemma-3n-e4b-it:free"


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/config", methods=["GET"])
def get_config():
    """Return available models, tones, and prompt presets"""
    return jsonify({
        "models": MODELS,
        "tones": list(PROMPTS_CONFIG.get("tone_modifiers", {}).keys()),
        "image_prompts": PROMPTS_CONFIG.get("image_prompts", {}),
        "negative_prompts": PROMPTS_CONFIG.get("negative_prompts", "")
    })


@app.route("/chat", methods=["POST"])
def chat():
    data = request.get_json()
    prompt = clean_text(data.get("prompt", ""))
    tone = data.get("tone", "friendly")
    model = data.get("model", DEFAULT_MODEL)
    conversation_id = data.get("conversation_id", "default")
    
    # Get or create conversation memory
    if conversation_id not in conversations:
        conversations[conversation_id] = []
    
    conversation_history = conversations[conversation_id]
    
    # Build system prompt with tone modifier
    system_prompt = PROMPTS_CONFIG.get("system_prompt", "You are MARKONE AI, a helpful assistant.")
    tone_modifier = PROMPTS_CONFIG.get("tone_modifiers", {}).get(tone, "")
    full_system_prompt = f"{system_prompt}\n\n[Tone: {tone_modifier}]" if tone_modifier else system_prompt
    
    # Add PDF context if available
    global uploaded_pdf_text
    if uploaded_pdf_text:
        full_system_prompt += f"\n\n[User has uploaded a document. Context from document (first 3000 chars):\n{uploaded_pdf_text[:3000]}]"
    
    # Build messages array with memory (last 5 exchanges = 10 messages)
    messages = [{"role": "system", "content": full_system_prompt}]
    
    # Add conversation history (last 10 messages for context)
    recent_history = conversation_history[-10:] if len(conversation_history) > 10 else conversation_history
    messages.extend(recent_history)
    
    # Add current user message
    messages.append({"role": "user", "content": prompt})
    
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5000",
        "X-Title": "MARKONE AI"
    }

    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": 1024,
        "temperature": 0.7
    }

    try:
        res = requests.post(
            f"{API_BASE_URL}/chat/completions",
            headers=headers, 
            json=payload,
            timeout=60
        )
        res.raise_for_status()
        response_data = res.json()
        
        if "choices" in response_data and len(response_data["choices"]) > 0:
            response_text = response_data["choices"][0]["message"]["content"]
        else:
            response_text = "I apologize, but I couldn't generate a response. Please try again."
        
        # Save to conversation memory
        conversation_history.append({"role": "user", "content": prompt})
        conversation_history.append({"role": "assistant", "content": response_text})
        
        # Keep only last 20 messages in memory
        if len(conversation_history) > 20:
            conversations[conversation_id] = conversation_history[-20:]
        
        return jsonify({
            "response": response_text,
            "model_used": model,
            "tone": tone
        })
        
    except requests.exceptions.Timeout:
        print("❌ Request timeout")
        return jsonify({"response": "⚠️ Request timed out. Please try again."}), 504
    except requests.exceptions.HTTPError as e:
        print(f"❌ HTTP Error: {e}")
        # Try fallback model
        return try_fallback_model(messages, headers, model)
    except Exception as e:
        print(f"❌ Error: {e}")
        return jsonify({"response": "⚠️ Something went wrong. Please try again."}), 500


def try_fallback_model(messages, headers, failed_model):
    """Try alternative models if primary fails"""
    for model_config in MODELS:
        if model_config["id"] != failed_model:
            try:
                payload = {
                    "model": model_config["id"],
                    "messages": messages,
                    "max_tokens": 1024,
                    "temperature": 0.7
                }
                res = requests.post(
                    f"{API_BASE_URL}/chat/completions",
                    headers=headers,
                    json=payload,
                    timeout=60
                )
                res.raise_for_status()
                response_data = res.json()
                
                if "choices" in response_data and len(response_data["choices"]) > 0:
                    return jsonify({
                        "response": response_data["choices"][0]["message"]["content"],
                        "model_used": model_config["id"],
                        "fallback": True
                    })
            except:
                continue
    
    return jsonify({"response": "⚠️ All models are currently unavailable. Please try again later."}), 503


@app.route("/api/conversation/clear", methods=["POST"])
def clear_conversation():
    """Clear conversation memory for a session"""
    data = request.get_json()
    conversation_id = data.get("conversation_id", "default")
    
    if conversation_id in conversations:
        conversations[conversation_id] = []
    
    return jsonify({"message": "Conversation cleared", "conversation_id": conversation_id})


@app.route("/upload", methods=["POST"])
def upload_pdf():
    file = request.files.get("file")
    if not file or not file.filename.endswith(".pdf"):
        return jsonify({"error": "Invalid file"}), 400

    os.makedirs("uploads", exist_ok=True)
    path = os.path.join("uploads", file.filename)
    file.save(path)

    global uploaded_pdf_text
    uploaded_pdf_text = extract_pdf_text(path)
    return jsonify({"message": "📄 PDF uploaded & processed successfully!", "chars_extracted": len(uploaded_pdf_text)})


@app.route("/generate-image", methods=["POST"])
def generate_image():
    try:
        data = request.get_json()
        prompt = clean_text(data.get("prompt", ""))
        style = data.get("style", None)
        
        if not prompt:
            return jsonify({"error": "Please provide a prompt"}), 400
        
        # Apply style template if specified
        if style and style in PROMPTS_CONFIG.get("image_prompts", {}):
            template = PROMPTS_CONFIG["image_prompts"][style]
            prompt = template.replace("[subject]", prompt).replace("[product]", prompt)
        
        # Add quality enhancers
        enhanced_prompt = f"{prompt}, high quality, detailed, 4k"
        
        # Use Pollinations.ai free image generation API
        import urllib.parse
        import time
        import hashlib
        
        encoded_prompt = urllib.parse.quote(enhanced_prompt)
        
        # Pollinations.ai URL
        pollinations_url = f"https://image.pollinations.ai/prompt/{encoded_prompt}?width=512&height=512&nologo=true&seed={int(time.time())}"
        
        # Create images directory
        images_dir = os.path.join(os.path.dirname(__file__), 'static', 'generated_images')
        os.makedirs(images_dir, exist_ok=True)
        
        # Generate unique filename
        filename = f"img_{hashlib.md5(enhanced_prompt.encode()).hexdigest()[:12]}_{int(time.time())}.png"
        filepath = os.path.join(images_dir, filename)
        
        # Download the image from Pollinations.ai
        print(f"🎨 Generating image: {enhanced_prompt[:50]}...")
        response = requests.get(pollinations_url, timeout=60, stream=True)
        response.raise_for_status()
        
        # Save to file
        with open(filepath, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        
        print(f"✅ Image saved: {filename}")
        
        # Return local URL
        local_url = f"/static/generated_images/{filename}"
        
        return jsonify({
            "image": local_url,
            "prompt_used": enhanced_prompt,
            "style": style,
            "filename": filename
        })
            
    except requests.exceptions.Timeout:
        print("❌ Image generation timeout")
        return jsonify({"error": "Image generation timed out. Please try again."}), 504
    except requests.exceptions.RequestException as e:
        print(f"❌ Image generation request error: {e}")
        return jsonify({"error": "Failed to generate image. Please try again."}), 503
    except Exception as e:
        print(f"❌ Image generation error: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/prompts", methods=["GET"])
def get_prompts():
    """Return available prompt presets"""
    return jsonify({
        "image_prompts": PROMPTS_CONFIG.get("image_prompts", {}),
        "negative_prompts": PROMPTS_CONFIG.get("negative_prompts", ""),
        "tone_modifiers": PROMPTS_CONFIG.get("tone_modifiers", {})
    })


def extract_pdf_text(filepath):
    text = ""
    try:
        with fitz.open(filepath) as pdf:
            for page in pdf:
                text += page.get_text()
    except Exception as e:
        print(f"PDF extraction error: {e}")
    return text[:10000]  # Limit to first 10k chars


def clean_text(text):
    if not text:
        return ""
    text = text.encode("utf-8", "ignore").decode("utf-8")
    text = re.sub(r'[\uD800-\uDFFF]', '', text)
    text = ''.join(c for c in text if unicodedata.category(c) != 'Cs')
    return text.strip()


# === NEW FEATURES ===

@app.route("/chat/stream", methods=["POST"])
def chat_stream():
    """Streaming chat endpoint using Server-Sent Events"""
    data = request.get_json()
    prompt = clean_text(data.get("prompt", ""))
    tone = data.get("tone", "friendly")
    model = data.get("model", DEFAULT_MODEL)
    conversation_id = data.get("conversation_id", "default")
    
    if conversation_id not in conversations:
        conversations[conversation_id] = []
    
    conversation_history = conversations[conversation_id]
    
    system_prompt = PROMPTS_CONFIG.get("system_prompt", "You are MARKONE AI, a helpful assistant.")
    tone_modifier = PROMPTS_CONFIG.get("tone_modifiers", {}).get(tone, "")
    full_system_prompt = f"{system_prompt}\n\n[Tone: {tone_modifier}]" if tone_modifier else system_prompt
    
    global uploaded_pdf_text
    if uploaded_pdf_text:
        full_system_prompt += f"\n\n[User has uploaded a document. Context from document (first 3000 chars):\n{uploaded_pdf_text[:3000]}]"
    
    messages = [{"role": "system", "content": full_system_prompt}]
    recent_history = conversation_history[-10:] if len(conversation_history) > 10 else conversation_history
    messages.extend(recent_history)
    messages.append({"role": "user", "content": prompt})
    
    def generate():
        headers = {
            "Authorization": f"Bearer {OPENROUTER_API_KEY}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:5000",
            "X-Title": "MARKONE AI"
        }
        
        payload = {
            "model": model,
            "messages": messages,
            "max_tokens": 1024,
            "temperature": 0.7,
            "stream": True
        }
        
        full_response = ""
        try:
            with requests.post(
                f"{API_BASE_URL}/chat/completions",
                headers=headers,
                json=payload,
                stream=True,
                timeout=120
            ) as response:
                for line in response.iter_lines():
                    if line:
                        line = line.decode('utf-8')
                        if line.startswith('data: '):
                            data_str = line[6:]
                            if data_str.strip() == '[DONE]':
                                break
                            try:
                                chunk = json.loads(data_str)
                                if 'choices' in chunk and len(chunk['choices']) > 0:
                                    delta = chunk['choices'][0].get('delta', {})
                                    content = delta.get('content', '')
                                    if content:
                                        full_response += content
                                        yield f"data: {json.dumps({'content': content})}\n\n"
                            except json.JSONDecodeError:
                                continue
            
            # Save to conversation memory
            conversation_history.append({"role": "user", "content": prompt})
            conversation_history.append({"role": "assistant", "content": full_response})
            if len(conversation_history) > 20:
                conversations[conversation_id] = conversation_history[-20:]
                
            yield f"data: {json.dumps({'done': True})}\n\n"
            
        except Exception as e:
            print(f"❌ Streaming error: {e}")
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
    
    return Response(generate(), mimetype='text/event-stream')


@app.route("/api/translate", methods=["POST"])
def translate_text():
    """Translate text using AI"""
    data = request.get_json()
    text = clean_text(data.get("text", ""))
    target_lang = data.get("target_language", "Spanish")
    
    if not text:
        return jsonify({"error": "No text provided"}), 400
    
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5000",
        "X-Title": "MARKONE AI"
    }
    
    payload = {
        "model": DEFAULT_MODEL,
        "messages": [
            {"role": "system", "content": f"You are a translator. Translate the following text to {target_lang}. Only respond with the translation, nothing else."},
            {"role": "user", "content": text}
        ],
        "max_tokens": 1024,
        "temperature": 0.3
    }
    
    try:
        res = requests.post(f"{API_BASE_URL}/chat/completions", headers=headers, json=payload, timeout=30)
        res.raise_for_status()
        response_data = res.json()
        
        if "choices" in response_data and len(response_data["choices"]) > 0:
            translation = response_data["choices"][0]["message"]["content"]
            return jsonify({"translation": translation, "target_language": target_lang})
        
        return jsonify({"error": "Translation failed"}), 500
        
    except Exception as e:
        print(f"❌ Translation error: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/link-preview", methods=["POST"])
def get_link_preview():
    """Get metadata preview for a URL"""
    data = request.get_json()
    url = data.get("url", "")
    
    if not url:
        return jsonify({"error": "No URL provided"}), 400
    
    try:
        parsed = urlparse(url)
        if not parsed.scheme:
            url = "https://" + url
            
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        }
        
        response = requests.get(url, headers=headers, timeout=10)
        response.raise_for_status()
        
        html = response.text
        
        # Simple regex-based metadata extraction
        title_match = re.search(r'<title[^>]*>([^<]+)</title>', html, re.IGNORECASE)
        title = title_match.group(1).strip() if title_match else parsed.netloc
        
        og_title = re.search(r'<meta[^>]*property=["\']og:title["\'][^>]*content=["\']([^"\']+)["\']', html, re.IGNORECASE)
        if og_title:
            title = og_title.group(1)
        
        og_desc = re.search(r'<meta[^>]*property=["\']og:description["\'][^>]*content=["\']([^"\']+)["\']', html, re.IGNORECASE)
        desc_match = re.search(r'<meta[^>]*name=["\']description["\'][^>]*content=["\']([^"\']+)["\']', html, re.IGNORECASE)
        description = (og_desc or desc_match)
        description = description.group(1)[:200] if description else ""
        
        og_image = re.search(r'<meta[^>]*property=["\']og:image["\'][^>]*content=["\']([^"\']+)["\']', html, re.IGNORECASE)
        image = og_image.group(1) if og_image else ""
        
        return jsonify({
            "title": title[:100],
            "description": description,
            "image": image,
            "url": url,
            "domain": parsed.netloc
        })
        
    except Exception as e:
        print(f"❌ Link preview error: {e}")
        return jsonify({"error": str(e), "url": url, "domain": urlparse(url).netloc}), 200


@app.route("/api/conversation-templates", methods=["GET"])
def get_conversation_templates():
    """Return conversation starter templates"""
    templates = {
        "coding_help": {
            "name": "💻 Coding Help",
            "description": "Get help with programming and debugging",
            "initial_context": "I need help with coding. Please be technical and provide code examples.",
            "suggested_prompts": ["Debug this code", "Explain this algorithm", "Optimize my code"]
        },
        "creative_writing": {
            "name": "✍️ Creative Writing",
            "description": "Brainstorm and write creative content",
            "initial_context": "I want to write something creative. Be imaginative and expressive.",
            "suggested_prompts": ["Write a short story", "Help me with poetry", "Create a plot outline"]
        },
        "learning": {
            "name": "📚 Learning & Education",
            "description": "Learn new concepts and topics",
            "initial_context": "I want to learn something new. Explain concepts clearly with examples.",
            "suggested_prompts": ["Teach me about...", "Explain like I'm 5", "Quiz me on..."]
        },
        "productivity": {
            "name": "⚡ Productivity",
            "description": "Plan, organize, and get things done",
            "initial_context": "Help me be more productive. Be concise and actionable.",
            "suggested_prompts": ["Create a todo list", "Plan my day", "Help me prioritize"]
        },
        "brainstorming": {
            "name": "💡 Brainstorming",
            "description": "Generate ideas and explore possibilities",
            "initial_context": "Let's brainstorm together. Think creatively and suggest many ideas.",
            "suggested_prompts": ["Give me 10 ideas for...", "What are the possibilities?", "Think outside the box"]
        }
    }
    return jsonify(templates)


if __name__ == "__main__":
    print("🚀 MARKONE AI Server Starting...")
    print(f"📦 Loaded {len(MODELS)} models")
    print(f"🎨 Loaded {len(PROMPTS_CONFIG.get('tone_modifiers', {}))} tone modifiers")
    print("✨ New features: Streaming, Translation, Link Previews")
    app.run(debug=True, host="0.0.0.0", port=5000)
