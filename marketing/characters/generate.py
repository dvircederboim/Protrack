"""Generate the recurring ProTrack characters with Google's image model.

Runs in GitHub Actions with the owner's Gemini key (secret BRAIN_API_KEY).
Lists the models the key can use, picks the newest image model, and writes one
PNG per character to marketing/characters/out/.
"""
import base64, json, os, re, sys, urllib.request, urllib.error

KEY = os.environ.get("GEMINI_KEY", "")
API = "https://generativelanguage.googleapis.com/v1beta"
OUT = os.path.join(os.path.dirname(__file__), "out")
WANT = os.environ.get("IMAGE_MODEL", "").strip()

STYLE = (
    "Stylized 3D character render in the look of a modern animated explainer film: "
    "smooth sculpted forms, slightly stylised proportions, believable skin, hair and fabric materials, "
    "soft global illumination and gentle contact shadows. Full body, standing, three-quarter view toward the camera, "
    "centered with space around the figure, plain warm cream studio background (#F3E9DC). "
    "No text, no logos, no watermark."
)

CAST = {
    "roei": "Roei, an Israeli online fitness coach in his early 30s, athletic build, short dark-brown hair with a textured quiff, "
            "short well-groomed dark beard, warm brown eyes, friendly confident smile. Charcoal hoodie with bright red drawstrings, "
            "black joggers, white sneakers. Holding a smartphone in one hand.",
    "michal": "Michal, an Israeli online fitness coach around 30, athletic, light-medium skin, chestnut-brown hair in a high ponytail, "
              "bright confident smile. Deep burgundy hoodie with bright red drawstrings, black leggings, white sneakers. Holding a tablet.",
    "dana": "Dana, a woman in her late 20s, fair skin, long straight light-brown hair, green eyes, slightly hesitant expression, "
            "glancing to the side. Slate-blue t-shirt, grey joggers, white sneakers. Holding a phone loosely at her side.",
    "ron": "Ron, a man in his late 20s, tan skin, black buzz-cut hair, eager questioning expression with raised eyebrows. "
           "Forest-green t-shirt, dark joggers, sneakers. Typing on his phone with both thumbs.",
    "yossi": "Yossi, a man in his mid 30s, light skin, short brown hair, blue eyes, a little out of shape, curious and slightly unsure smile. "
             "Brown t-shirt, navy track pants, new sneakers. Holding a water bottle.",
    "maya": "Maya, a woman in her mid 30s, light skin, dark-brown hair in a messy bun, warm tired smile of a busy working mom. "
            "Teal-blue t-shirt, black leggings, sneakers. Phone in one hand, car keys in the other.",
    "noa": "Noa, a woman in her late 20s, dark-brown skin, big natural curly black hair, fit and strong, proud confident smile. "
           "Purple athletic top, black leggings, sneakers. Hands on hips.",
}


def call(method, path, body=None):
    req = urllib.request.Request(f"{API}/{path}", method=method, headers={"x-goog-api-key": KEY, "Content-Type": "application/json"},
                                 data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        msg = e.read().decode(errors="replace")
        raise RuntimeError(f"HTTP {e.code}: {msg[:600]}")


def pick_model():
    names = []
    token = ""
    while True:
        res = call("GET", "models?pageSize=200" + (f"&pageToken={token}" if token else ""))
        for m in res.get("models", []):
            if "generateContent" in m.get("supportedGenerationMethods", []):
                names.append(m["name"].split("/", 1)[1])
        token = res.get("nextPageToken", "")
        if not token:
            break
    image = [n for n in names if "image" in n]
    print("Image models this key can use:", ", ".join(image) or "none")
    if WANT:
        if WANT not in names:
            sys.exit(f"Requested model {WANT} is not available to this key.")
        return WANT
    if not image:
        sys.exit("No image model is available to this key.")

    def rank(n):
        v = re.findall(r"(\d+(?:\.\d+)?)", n)
        return (float(v[0]) if v else 0, "pro" in n, "preview" not in n)
    return sorted(image, key=rank)[-1]


def generate(model, name, who):
    body = {
        "contents": [{"parts": [{"text": f"{who}\n\n{STYLE}"}]}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "3:4"}},
    }
    try:
        res = call("POST", f"models/{model}:generateContent", body)
    except RuntimeError as e:
        if "imageConfig" in str(e) or "aspect" in str(e).lower():
            body["generationConfig"] = {"responseModalities": ["TEXT", "IMAGE"]}
            res = call("POST", f"models/{model}:generateContent", body)
        else:
            raise
    for c in res.get("candidates", []):
        for p in c.get("content", {}).get("parts", []):
            data = p.get("inlineData") or p.get("inline_data")
            if data:
                path = os.path.join(OUT, f"{name}.png")
                with open(path, "wb") as f:
                    f.write(base64.b64decode(data["data"]))
                print(f"{name}: saved {path}")
                return True
    print(f"{name}: no image returned: {json.dumps(res)[:400]}")
    return False


if __name__ == "__main__":
    if not KEY:
        sys.exit("BRAIN_API_KEY is not set.")
    os.makedirs(OUT, exist_ok=True)
    model = pick_model()
    print("Using model:", model)
    only = [n for n in os.environ.get("ONLY", "").split(",") if n]
    ok = 0
    for name, who in CAST.items():
        if only and name not in only:
            continue
        try:
            ok += generate(model, name, who)
        except RuntimeError as e:
            print(f"{name}: failed: {e}")
    with open(os.path.join(OUT, "model.txt"), "w") as f:
        f.write(model + "\n")
    print(f"Done: {ok} images.")
    if ok == 0:
        sys.exit(1)
