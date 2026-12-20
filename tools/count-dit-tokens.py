#!/usr/bin/env python3
"""Count ACE-Step DiT text / lyrics tokens with the real local tokenizer.

Usage (project root, ACE-Step venv, offline, no bytecode, nothing written under .ace-step/):
  HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 .ace-step/.mac-venv/bin/python -B -I tools/count-dit-tokens.py payload.json
  ... tools/count-dit-tokens.py --fixture tests/fixtures/dit-token-counts.json   # fill the "python" fields in place

The DiT text is rebuilt here independently of dit-tokens.js, from the server code:
  acestep/constants.py SFT_GEN_PROMPT, DEFAULT_DIT_INSTRUCTION
  acestep/core/generation/handler/metadata_utils.py _build_metadata_dict, _dict_to_meta_string
  acestep/core/generation/handler/prompt_utils.py _format_lyrics
  conditioning_text.py: tokenizer(text, truncation=True, max_length=256 / 2048)
"""
import json, os, pathlib, sys

os.environ.setdefault('HF_HUB_OFFLINE', '1')
os.environ.setdefault('TRANSFORMERS_OFFLINE', '1')
ROOT = pathlib.Path(__file__).resolve().parent.parent
TOKENIZER_DIR = ROOT / '.ace-step/checkpoints/Qwen3-Embedding-0.6B'
SFT_GEN_PROMPT = "# Instruction\n{}\n\n# Caption\n{}\n\n# Metas\n{}<|endoftext|>\n"
INSTRUCTION = 'Fill the audio semantic mask based on the given conditions:'

_tok = None
def tok():
    global _tok
    if _tok is None:
        from transformers import AutoTokenizer
        _tok = AutoTokenizer.from_pretrained(str(TOKENIZER_DIR), local_files_only=True)
    return _tok

def meta_string(p):
    bpm = p.get('bpm') or 'N/A'
    key = p.get('key_scale') or ''
    key = key if key.strip() else 'N/A'
    ts = p.get('time_signature') or ''
    ts = ts if ts.strip() and ts != 'N/A' else 'N/A'
    d = p.get('audio_duration')
    dur = f'{int(d)} seconds' if d is not None else '30 seconds'
    return f'- bpm: {bpm}\n- timesignature: {ts}\n- keyscale: {key}\n- duration: {dur}\n'

def dit_text(p):
    return SFT_GEN_PROMPT.format(INSTRUCTION, p['prompt'], meta_string(p))

def lyrics_text(p):
    return f"# Languages\n{p.get('vocal_language', 'en')}\n\n# Lyric\n{p.get('lyrics', '')}<|endoftext|>"

def n(text):
    return len(tok()(text).input_ids)

def n_no_eos(text):
    return len(tok()(text, add_special_tokens=False).input_ids)

def cut_index(text, max_length=256):
    """UTF-16 offset of the first original character dropped by truncation=True, max_length."""
    t = tok()
    full = t(text, return_offsets_mapping=True)
    kept = t(text, truncation=True, max_length=max_length).input_ids
    if len(full.input_ids) <= max_length:
        return None
    content = len(kept) - 1  # kept content tokens; the last kept id is the post-processor EOS
    assert full.input_ids[:content] == kept[:content]
    start = full.offset_mapping[content][0]
    return len(text[:start].encode('utf-16-le')) // 2

def measure(p):
    dt = dit_text(p)
    return {
        'ditText': dt,
        'ditTokens': n(dt),
        'captionTokens': n_no_eos(p['prompt']),
        'lyricsTokens': n(lyrics_text(p)),
        'cutIndex': cut_index(dt),
    }

def fill_fixture(path):
    fx = json.loads(pathlib.Path(path).read_text(encoding='utf-8'))
    for c in fx['cases']:
        if c['kind'] == 'text':
            c['python'] = {'tokens': n(c['text']), 'tokensNoEos': n_no_eos(c['text']), 'cutIndex': cut_index(c['text'])}
        elif c['kind'] == 'payload':
            p = c['payload'] if 'payload' in c else json.loads((ROOT / c['file']).read_text(encoding='utf-8'))
            m = measure(p)
            if not c.get('keepDitText'):
                m.pop('ditText')
            c['python'] = m
        else:
            raise SystemExit('unknown case kind: ' + c['kind'])
    fx['generatedBy'] = 'tools/count-dit-tokens.py (transformers AutoTokenizer, local files only)'
    pathlib.Path(path).write_text(json.dumps(fx, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f"filled {len(fx['cases'])} cases in {path}")

def main(argv):
    if len(argv) == 2 and argv[0] == '--fixture':
        return fill_fixture(argv[1])
    if len(argv) != 1:
        raise SystemExit(__doc__)
    p = json.loads(pathlib.Path(argv[0]).read_text(encoding='utf-8'))
    m = measure(p)
    m.pop('ditText')
    print(json.dumps(m, indent=1))

if __name__ == '__main__':
    main(sys.argv[1:])
