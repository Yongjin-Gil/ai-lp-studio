# 완성한 노래에서 가사 줄마다 부르기 시작하는 시각을 잰다. 노래를 새로 만들지 않는다.
# 완성된 소리를 ACE-Step(v15-turbo)에 다시 읽혀, 순간마다 어느 글자를 보고 있는지(cross-attention)로 맞춘다.
#   .ace-step/.mac-venv/bin/python tools/lyric-times.py jobs.json times.json [곡 제목 …]
import json, os, sys, time
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '.ace-step')
os.environ['ACESTEP_PROJECT_ROOT'] = ROOT
sys.path.insert(0, ROOT)
import torch, torchaudio
from loguru import logger
logger.remove(); logger.add(sys.stderr, level='WARNING')
from acestep.handler import AceStepHandler
from acestep.constants import TASK_INSTRUCTIONS

class Ready(Exception): pass

def load():
    h = AceStepHandler()
    msg, ok = h.initialize_service(ROOT, 'acestep-v15-turbo', device='mps', use_mlx_dit=False)
    if not ok: raise SystemExit(msg)
    def stop(payload, **_):  # 조건이 다 준비되면 멈춘다(소리를 만드는 단계로 가지 않는다)
        h.ready = payload
        raise Ready
    h._execute_service_generate_diffusion = stop
    return h

@torch.inference_mode()
def measure(h, job, seeds=(1, 2)):
    p = job['payload']
    wav = h.process_src_audio(job['file'])
    sec = wav.shape[-1] / 48000
    try:
        h.service_generate(captions=p['prompt'], lyrics=p['lyrics'], target_wavs=wav.unsqueeze(0), metas=[{'bpm': p['bpm'], 'keyscale': p['key_scale'], 'timesignature': p['time_signature'], 'duration': int(p['audio_duration'])}],
                           vocal_languages=[p['vocal_language']], instructions=[TASK_INSTRUCTIONS['cover']], infer_steps=8, seed=1, task_type='cover')
    except Ready: pass
    d = h.ready; src = d['src_latents']
    enc, mask, ctx = h.model.prepare_condition(
        text_hidden_states=d['text_hidden_states'], text_attention_mask=d['text_attention_mask'], lyric_hidden_states=d['lyric_hidden_states'], lyric_attention_mask=d['lyric_attention_mask'],
        refer_audio_acoustic_hidden_states_packed=d['refer_audio_acoustic_hidden_states_packed'], refer_audio_order_mask=d['refer_audio_order_mask'], hidden_states=src, attention_mask=torch.ones(src.shape[:2], device=src.device, dtype=src.dtype),
        silence_latent=h.silence_latent, src_latents=src, chunk_masks=d['chunk_mask'], is_covers=d['is_covers'], precomputed_lm_hints_25Hz=d['precomputed_lm_hints_25Hz'])
    runs = []
    for s in seeds:
        r = h.get_lyric_timestamp(d['target_latents'], enc, mask, ctx, d['lyric_token_idss'], sec, vocal_language=p['vocal_language'], inference_steps=8, seed=s)
        if not r['success']: raise RuntimeError(r['error'])
        runs.append([(x.text, x.start, x.end, [(k.text, round(k.start, 2), round(k.end, 2)) for k in x.tokens]) for x in r['sentence_timestamps']])
    return {'album': job['album'], 'no': job['no'], 'takeId': job['takeId'], 'title': job['title'], 'seconds': sec, 'runs': runs}

if __name__ == '__main__':
    jobs = json.load(open(sys.argv[1])); only = sys.argv[3:]
    h = load(); out = []
    for j in jobs:
        if only and j['title'] not in only: continue
        t = time.time(); out.append(measure(h, j)); print(j['title'], round(time.time() - t, 1), '초', flush=True)
        json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False)
