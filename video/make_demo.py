"""Make a narrated 1080p walkthrough from the real app.
Requires Python with Playwright, Chromium, imageio-ffmpeg, and Piper TTS.
Set PIPER_PYTHON and PIPER_VOICE to a Piper interpreter and en_US-ljspeech-high.onnx.
The output is a video, timed captions and a plain text transcript.
"""
import functools, http.server, json, math, os, pathlib, socketserver, subprocess, sys
import tempfile, threading, wave
import imageio_ffmpeg
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
HERE = ROOT / 'video'
PIPER_PY = pathlib.Path(os.environ.get('PIPER_PYTHON', sys.executable))
PIPER_VOICE = pathlib.Path(os.environ.get('PIPER_VOICE', HERE / 'voices/en_US-ljspeech-high.onnx')).resolve()
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
FPS = 25


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(QuietHandler, directory=str(DOCS))
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f'http://127.0.0.1:{httpd.server_address[1]}/'


# Spoken words, a concise caption and the corresponding app action.
SCENES = [
    ("Could a heavier shelf bracket leave a smaller carbon footprint? Try it in Second Life.",
     "Can a heavier bracket have a smaller carbon footprint?", "open"),
    ("Choose the plastic used in milk jugs. Hold the load and the bending limit constant.",
     "HDPE   •   200 N load   •   0.60 mm bending limit", "choose"),
    ("Orange shows new plastic. Green shows recycled plastic. The recycled grade is softer.",
     "Orange is virgin plastic. Green is recycled.", "compare"),
    ("So the estimate rises from a hundred and eighty-nine grams to about two hundred and seven.",
     "Estimated mass rises from 189.1 g to 206.7 g.", "mass"),
    ("But recycling this plastic emits much less per kilogram. The estimate falls by about sixty-eight percent.",
     "Production footprint falls from 0.357 to 0.116 kg CO₂e.", "cut"),
    ("Give scrap a share of its first life, and the saving shrinks to about twenty-nine percent.",
     "Shared accounting cuts the estimated saving to about 29%.", "shared"),
    ("Tighten the bending limit. Watch the web fill in. Loosen it, and the part gets lighter.",
     "The same material needs a different shape when the limit changes.", "limit"),
    ("A finite element solver tests how the plate bends. Moving the load makes it solve again in the browser.",
     "Moving the load starts six fresh calculations. Wait time shortened.", "pins"),
    ("Now switch to polypropylene. The choice depends on which two grades you buy.",
     "Supplier stiffness matters. Try polypropylene.", "pp"),
    ("Pairing every published sheet in this sample gives almost two thousand comparisons per part.",
     "53 recycled grades × 37 virgin grades = 1,961 pairs per part", "pairs"),
    ("For the bracket, the recycled grade wins fewer comparisons when it shares the original emissions.",
     "Recycled wins 1,912 pairs under cut-off and 1,678 under shared.", "bars"),
    ("The solver matched two published beam tests closely. Reading between shapes is less reliable.",
     "Two beam benchmarks agree within 0.02%.", "validation"),
    ("One sparse bridge design bent over twice as far as allowed in a direct check.",
     "The recycled PP bridge check exceeded its limit by 140%.", "risk"),
    ("Use this to choose what to test. A real part still needs a physical check.",
     "Screen the material first. Test the actual part.", "end"),
    ("The code, sources, failed checks, and details of A I assistance are public.",
     "Second Life   •   Aarav Nagar   •   AI-assisted build and synthetic narration", "credit"),
]


def scene(p, key):
    if key == 'open':
        p.wait_for_selector('.summary-card')
        p.evaluate("document.body.style.zoom='0.80'")
    elif key == 'choose':
        p.locator('[data-material="hdpe"]').click()
        jump(p, '.board-card', 18)
    elif key == 'compare':
        for mode in ('virgin', 'recycled', 'overlay'):
            p.locator(f'[data-view="{mode}"]').click()
            yield 35
    elif key == 'mass':
        jump(p, '.slider-grid', 480)
    elif key == 'cut':
        jump(p, '[data-material="hdpe"]', 175)
    elif key == 'shared':
        p.locator('[data-rule="shared"]').click()
        jump(p, '[data-material="hdpe"]', 175)
    elif key == 'limit':
        jump(p, '.board-card', 7)
        yield from track(p, '#limit-slider', 60, 25, 20)
        yield 17
        yield from track(p, '#limit-slider', 25, 95, 24)
    elif key == 'pins':
        p.locator('#reset-pins').click()
        jump(p, '.board-card', 8)
        p.locator('.pin-load').press('Shift+ArrowLeft')
        p.wait_for_function("document.getElementById('solve-status').textContent.includes('Carving')", timeout=90000)
        yield 30
        p.wait_for_function("document.getElementById('solve-status').textContent.includes('Solved custom')", timeout=180000)
    elif key == 'pp':
        p.locator('#reset-pins').click()
        p.locator('[data-material="pp"]').click()
        jump(p, '.board-card', 10)
    elif key == 'pairs':
        jump(p, '#pp-sub', 76)
    elif key == 'bars':
        jump(p, '#findings-section', 12)
    elif key == 'validation':
        jump(p, '#validation-section', 18)
    elif key == 'risk':
        jump(p, '#findings-section', 20)
    elif key == 'end':
        p.locator('[data-part="rack"]').click()
        p.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    elif key == 'credit':
        p.locator('[data-part="bracket"]').click()
        p.locator('[data-material="hdpe"]').click()
        p.locator('[data-rule="cut"]').click()
        p.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    yield 1


def synth_audio(tmp: pathlib.Path):
    script = tmp / 'run_piper.py'
    lines_json = tmp / 'lines.json'
    dur_json = tmp / 'durations.json'
    lines_json.write_text(json.dumps([c for c, _, _ in SCENES]), encoding='utf-8')
    script.write_text(
        "import json, pathlib, wave\n"
        "from piper import PiperVoice\n"
        f"voice = PiperVoice.load(r'{PIPER_VOICE}')\n"
        f"lines = json.loads(pathlib.Path(r'{lines_json}').read_text(encoding='utf-8'))\n"
        "out = []\n"
        "for i, text in enumerate(lines):\n"
        f"    p = pathlib.Path(r'{tmp}') / f'line_{{i}}.wav'\n"
        "    with wave.open(str(p), 'wb') as f:\n"
        "        voice.synthesize_wav(text, f)\n"
        "    with wave.open(str(p), 'rb') as f:\n"
        "        out.append({'file': str(p), 'seconds': f.getnframes() / f.getframerate()})\n"
        f"pathlib.Path(r'{dur_json}').write_text(json.dumps(out), encoding='utf-8')\n",
        encoding='utf-8',
    )
    subprocess.run([str(PIPER_PY), str(script)], check=True, env={**os.environ, "PYTHONUTF8": "1"})
    return json.loads(dur_json.read_text(encoding='utf-8'))


def stamp(sec: float) -> str:
    ms = max(0, round(sec * 1000))
    return f'{ms // 3600000:02}:{(ms // 60000) % 60:02}:{(ms // 1000) % 60:02},{ms % 1000:03}'


def prepare_sound(tmp):
    spoken = synth_audio(tmp)
    lengths, captions, t = [], [], 0
    with wave.open(str(tmp / 'track.wav'), 'wb') as out:
        for i, (_, label, _) in enumerate(SCENES):
            with wave.open(spoken[i]['file'], 'rb') as line:
                sr = line.getframerate()
                assert line.getsampwidth() == 2 and line.getnchannels() == 1
                if i == 0:
                    out.setparams(line.getparams())
                n = math.ceil((spoken[i]['seconds'] + (1.35 if i == len(SCENES)-1 else 0.6)) * FPS)
                before = int(sr * 0.16)
                after = int(sr * n / FPS) - line.getnframes() - before
                out.writeframes(b'\0\0' * before + line.readframes(line.getnframes()) + b'\0\0' * after)
                lengths.append(n)
                captions.append(f'{i+1}\n{stamp(t)} --> {stamp(t+n/FPS-.04)}\n{label}\n')
                t += n / FPS
    (tmp / 'labels.srt').write_text('\n'.join(captions), encoding='utf-8')
    return lengths


def track(page, selector, start, end, count=20):
    for i in range(1, count + 1):
        v = round(start + (end-start) * (1 - math.cos(math.pi*i/count)) / 2)
        if selector == '#limit-slider':
            v /= 100
        page.locator(selector).evaluate("""(el,v) => {
            el.value = v; el.dispatchEvent(new Event('input',{bubbles:true}));
        }""", v)
        yield 2


def jump(page, selector, margin=10):
    page.locator(selector).first.evaluate("""(el,m) => {
        window.scrollTo({top: window.scrollY+el.getBoundingClientRect().top-m, behavior: 'instant'});
    }""", margin)


def capture(tmp, lengths):
    httpd, url = serve()
    frames = []
    try:
        with sync_playwright() as p:
            exe = pathlib.Path(os.environ.get('LOCALAPPDATA', '')) / 'ms-playwright/chromium-1255/chrome-win64/chrome.exe'
            browser = p.chromium.launch(executable_path=str(exe) if exe.exists() else None, args=['--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1440, 'height': 720}, device_scale_factor=4/3)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(url, wait_until='networkidle', timeout=90000)
            page.evaluate('document.fonts.ready')
            for i, ((_, _, key), n) in enumerate(zip(SCENES, lengths)):
                print(f'[{i+1}/{len(SCENES)}] {key} {n/FPS:.2f}s', flush=True)
                remaining = n
                for hold in scene(page, key):
                    name = f'view-{len(frames):04}.png'
                    page.screenshot(path=str(tmp / name), animations='disabled', timeout=60000)
                    frames.append([name, hold])
                    remaining -= hold
                assert remaining >= 0, f'{key} exceeds narration by {-remaining/FPS:.2f}s'
                frames[-1][1] += remaining
            assert not errors, errors
            browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()
    lines = ['ffconcat version 1.0']
    for name, ticks in frames:
        lines += [f"file '{name}'", f'duration {ticks/FPS:.3f}']
    lines.append(f"file '{frames[-1][0]}'")
    (tmp / 'shots.ffconcat').write_text('\n'.join(lines)+'\n', encoding='ascii')


def main():
    assert PIPER_VOICE.is_file(), 'Set PIPER_VOICE to a Piper model'
    with tempfile.TemporaryDirectory(prefix='walkthrough_') as directory:
        tmp = pathlib.Path(directory)
        lengths = prepare_sound(tmp)
        capture(tmp, lengths)
        style = ('FontName=Segoe UI,Fontsize=11.4,PrimaryColour=&H00FFFFFF,Bold=1,'
                 'Outline=0,Shadow=0,Alignment=2,MarginV=10,MarginL=8,MarginR=8')
        vf = (f"fps={FPS},scale=1920:960:flags=lanczos,pad=1920:1080:0:0:color=0x121920,"
              f"subtitles=labels.srt:force_style='{style}',format=yuv420p")
        subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'shots.ffconcat',
                        '-i', 'track.wav', '-vf', vf, '-af', 'loudnorm=I=-16:TP=-1.8:LRA=9', '-ar', '48000',
                        '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', '-threads', '5', '-c:a', 'aac',
                        '-b:a', '160k', '-movflags', '+faststart', '-t', f'{sum(lengths)/FPS:.3f}',
                        str(HERE / 'demo.mp4')], cwd=tmp, check=True)
        (HERE / 'captions.srt').write_bytes((tmp / 'labels.srt').read_bytes())
        (HERE / 'transcript.txt').write_text('\n\n'.join(s[0] for s in SCENES)+'\n', encoding='utf-8')
        print(f'Created {HERE / "demo.mp4"} ({sum(lengths)/FPS:.2f} seconds).')


if __name__ == '__main__':
    main()
