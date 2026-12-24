# Voz natural de SION (GOD'S FAM 0.6.0): Piper 1.5 (GPL-3.0) como programa aparte, sin mezclar con el código de GOD'S FAM.
# Lee peticiones JSON por la entrada (una por línea) y devuelve el audio WAV en base64 por la salida.
# Las voces se cargan una vez y se quedan en memoria mientras el programa está abierto. Sin red.
import base64
import io
import json
import sys
import wave

sys.stdout.reconfigure(encoding="utf-8")
sys.stdin.reconfigure(encoding="utf-8")

try:
    from piper_tts import PiperVoice, SynthesisConfig  # noqa: E402
except ImportError:
    from piper import PiperVoice, SynthesisConfig  # noqa: E402

voices = {}


def load(path):
    v = voices.get(path)
    if v is None:
        # solo la voz del asistente en uso: al cambiar de asistente se suelta la anterior (menos memoria)
        voices.clear()
        v = PiperVoice.load(path)
        voices[path] = v
    return v


def say(req):
    voice = load(req["model"])
    cfg = SynthesisConfig(
        speaker_id=req.get("speaker"),
        length_scale=req.get("length"),
        noise_scale=req.get("noise"),
        noise_w_scale=req.get("noisew"),
    )
    rate = voice.config.sample_rate
    gap = b"\x00\x00" * int(rate * float(req.get("silence", 0.25)))
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        first = True
        for chunk in voice.synthesize(req["text"], syn_config=cfg):
            if not first:
                w.writeframes(gap)
            w.writeframes(chunk.audio_int16_bytes)
            first = False
    return base64.b64encode(out.getvalue()).decode("ascii")


print(json.dumps({"ready": True}), flush=True)
for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    req = {}
    try:
        req = json.loads(line)
        if req.get("warm"):
            load(req["model"])
            print(json.dumps({"id": req.get("id"), "ok": True}), flush=True)
            continue
        print(json.dumps({"id": req.get("id"), "wav": say(req)}), flush=True)
    except Exception as e:  # noqa: BLE001
        print(json.dumps({"id": req.get("id"), "error": str(e)[:300]}), flush=True)
