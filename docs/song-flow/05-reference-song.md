# 기준 예시: 인디 → 기타 밴드의 세 컨셉

[계획 목차](README.md) · [카탈로그](02-catalog.md) · [생성 계약](03-engineering.md) · [인수 기준](04-delivery.md) · [구현 티켓](06-tickets.md)

개발자와 음악 검수자가 같은 곡으로 확인하기 위한 예시다. 값은 [02](02-catalog.md)의 데이터와 [03](03-engineering.md)의 조립 규칙을 그대로 적용한 결과이며, 규칙이 바뀌면 이 문서도 함께 고친다. §1–§11은 band-lift 한 곡을 처음부터 끝까지, §12·§13은 intimate·pulse가 band-lift와 어떻게 달라야 하는지 짧게 보여준다.

**이 문서에서 실제로 확인한 것과 아닌 것.** 아래 토큰 수, 음절 수, 길이·구간 시각, 큐 중복 없음, 고친 줄의 위치는 문서 작성 때 `.ace-step/.mac-venv`의 `transformers`와 설치된 `Qwen3-Embedding-0.6B` 토크나이저로 메모리에서 계산해 확인했다. 앱 코드가 이 값을 만드는지(A 검사), 브라우저에서 그대로 보내는지(B 검사), 서버가 같은 입력을 만드는지(V-10), 소리가 의도대로 나는지(L 검사)는 아직 아무것도 실행하지 않았다.

## 이 문서의 가사는 제품에 넣지 않는다

| 구분 | 무엇 | 어디에 둠 |
|---|---|---|
| **제품이 매번 같은 글자로 쓰는 것** | 구간 태그와 큐, Styles의 편곡 문장, Human의 목소리·말투·컨셉 문장 | `genre-catalog.js` (02에서 옮김) |
| **제품이 매번 새로 쓰는 것** | 제목, 가사 줄, 훅, Human의 낱말 지시, Styles 질감 문장 선택 | 텍스트 모델 출력과 앱의 선택 |
| **이 문서에만 있는 것** | 아래 가사, 제목 ‘손에 익은 문’, 낱말 지시, §12·§13의 예시 줄 | 테스트 데이터 `tests/fixtures/reference/indie-band--band-lift.json`, `indie-band--intimate.json`, `indie-band--pulse.json`(T-01에서 만들고 T-05에서 원출력 추가, 모두 `"fixtureOnly": true`). `index.html`이 불러오는 어떤 파일에도 넣지 않는다 |

## 1. 선택 데이터

이야기 화면에서 가사 언어 한국어, 목소리는 기본값 ‘남성 · 중저음’, 말투는 band-lift 기본값 ‘낮고 담담한 대화체’를 그대로 둔다. 고급 설정은 열지 않는다.

```json
{
  "selection": {
    "genreId": "indie",
    "subgenreId": "indie-band",
    "conceptId": "band-lift",
    "country": null
  },
  "storyInput": {
    "story": "이사를 마치고 돌아오는 길, 이제 내 열쇠로 열리지 않는 문 앞에 섰다.",
    "lyricsLanguage": "ko",
    "voiceId": "male",
    "deliveryId": "plain-talk",
    "deliveryTouched": false,
    "advanced": null
  }
}
```

## 2. SongBrief

‘가사와 프롬프트 작성’을 누를 때 `buildBrief()`가 만드는 값이다. 조립에 필요한 문장이 모두 들어 있어, 이후 단계는 카탈로그를 다시 읽지 않는다. `startSec`은 88 BPM 4/4에서 한 마디 2.727초로 계산한 이론 위치(소수 첫째 자리 반올림)다. 길이는 `ceil(42 × 4 × 60 / 88) + 2 = ceil(114.55) + 2 = 117`초다.

```json
{
  "schemaVersion": 1,
  "genreId": "indie",
  "subgenreId": "indie-band",
  "conceptId": "band-lift",
  "story": "이사를 마치고 돌아오는 길, 이제 내 열쇠로 열리지 않는 문 앞에 섰다.",
  "lyricsLanguage": "ko",
  "voiceId": "male",
  "deliveryId": "plain-talk",
  "bpm": 88,
  "timeSignature": "4/4",
  "keyScale": "G major",
  "durationMode": "auto",
  "durationSec": 117,
  "totalBars": 42,
  "sections": [
    {"id": "intro", "tag": "Intro", "bars": 4, "level": "0", "vocal": "none", "extras": [], "startSec": 0, "cue": "single picked guitar notes"},
    {"id": "verse1", "tag": "Verse 1", "bars": 8, "level": "1", "vocal": "sung", "extras": [], "slots": "v1[8]", "startSec": 10.9, "cue": "picked guitar, long bass notes, rim clicks"},
    {"id": "chorus", "tag": "Chorus", "bars": 8, "level": "2", "vocal": "sung", "extras": [], "slots": ["A", "x", "A", "y"], "startSec": 32.7, "cue": "short strummed chords, steady bass, light snare"},
    {"id": "verse2", "tag": "Verse 2", "bars": 8, "level": "1", "vocal": "sung", "extras": [], "slots": "v2[8]", "startSec": 54.5, "cue": "picked guitar, long bass notes, rim clicks"},
    {"id": "bridge", "tag": "Bridge", "bars": 4, "level": "0", "vocal": "sung", "extras": ["last-beat-empty"], "slots": "br[2]", "startSec": 76.4, "cue": "single picked guitar notes, last beat empty"},
    {"id": "finalChorus", "tag": "Final Chorus", "bars": 8, "level": "3", "vocal": "sung", "extras": [], "slots": ["A", "x", "A", "y2"], "startSec": 87.3, "cue": "ringing open guitar chords, walking bass, full kit; voice stays low and level"},
    {"id": "outro", "tag": "Outro", "bars": 2, "level": null, "vocal": "none", "extras": [], "startSec": 109.1, "cue": "one band hit, ring out, silence"}
  ],
  "slotSyllables": {
    "v1": [
      7,
      10
    ],
    "v2": [
      7,
      10
    ],
    "br": [
      6,
      10
    ],
    "A": [
      5,
      7
    ],
    "x": [
      7,
      10
    ],
    "y": [
      7,
      10
    ],
    "y2": [
      7,
      10
    ]
  },
  "finalVariation": "y2 != y",
  "text": {
    "styles": {
      "head": "Korean melodic indie band rock.",
      "palette": "Clean electric guitar, fingerstyle bass, small live drum kit",
      "texture": "light room ambience",
      "textureOptions": [
        "light room ambience",
        "a close-miked dry amp",
        "soft tape warmth"
      ],
      "arc": [
        "Verses: picked guitar notes, long bass notes, rim clicks.",
        "First chorus: short strummed guitar chords, steady bass, light snare.",
        "Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests.",
        "Final chorus: ringing open guitar chords, walking bass, full kit with crash."
      ],
      "safety": "Only the band grows.",
      "avoid": "No distortion, power chords, synths, strings or key changes.",
      "outro": "Ending: one band hit, ring-out, silence."
    },
    "human": {
      "voice": "Adult male mid-low chest voice, singing Korean almost spoken, plain and steady.",
      "lines": [
        "Every chorus: same melody, low register and level; hold the vowels of “{A}”."
      ],
      "bans": "No belting, ad-libs or harmonies.",
      "ending": "Release the last word early."
    }
  },
  "checkWords": [
    "distort",
    "power chord",
    "synth",
    "string section",
    "orchestra",
    "key change",
    "modulat",
    "belt",
    "high note",
    "higher",
    "louder",
    "ad-lib",
    "adlib",
    "harmon",
    "double",
    "falsetto",
    "shout"
  ],
  "strip": {
    "start": [
      "verse1",
      "verse2"
    ],
    "chorus": [
      "chorus"
    ],
    "end": [
      "finalChorus",
      "outro"
    ]
  },
  "textureIndex": 0,
  "country": null
}
```

## 3. 텍스트 모델 원출력 (테스트용)

`assemble()`이 아래 원출력에서 §4의 세 칸을 글자까지 같게 만들어야 한다(A-05). 한국어 음절 수(공백 제외)는 모두 [02 멜로디 규칙](02-catalog.md#멜로디가-단조로운-문제-무엇을-데이터로-관리하나) 범위 안이다: v1 [9, 7, 9, 7, 9, 7, 9, 8], v2 [9, 7, 9, 9, 9, 7, 9, 8] (범위 7–10), A [7] (5–7), x [10]·y [8]·y2 [9] (7–10), br [9, 6] (6–10). 훅 `A`는 5토큰으로 상한 12 이하다.

```json
{
  "title": "손에 익은 문",
  "slots": {
    "v1": [
      "빈 트럭이 먼저 떠나고",
      "나는 버스를 탔어",
      "주머니 속 열쇠고리가",
      "오늘따라 가벼워",
      "반납한 건 하나뿐인데",
      "손이 자꾸 세어 봐",
      "내리는 곳을 지나쳐서",
      "옛날 정류장에 섰어"
    ],
    "A": "손이 먼저 기억해",
    "x": "셋째 계단 삐걱이는 소리",
    "y": "아직 주머니 속 열쇠",
    "v2": [
      "열쇠를 꽂아 돌려 봐도",
      "반 바퀴에서 멈춰",
      "문 너머 낯선 텔레비전",
      "저녁 뉴스가 새어 나와",
      "초인종 위에 붙은 이름",
      "소리 내서 읽어 봐",
      "열쇠를 고리에서 빼서",
      "우편함에 넣고 왔어"
    ],
    "br": [
      "계단 불이 꺼질 때까지",
      "거기 서 있었어"
    ],
    "y2": "이제 빈 고리를 쥐고 가"
  },
  "wordNotes": [
    {
      "word": "반 바퀴에서",
      "note": "stop short, as if the key just jammed"
    }
  ]
}
```

## 4. 검수용 세 칸 (v1 · AI 초안)

곡 제목: **손에 익은 문**

필수 문장(첫 후렴 편성·브리지 끝 한 박 쉼 포함)과 질감, 낱말 지시를 모두 넣으면 DiT 텍스트 입력이 `ASSEMBLY_TARGET` 240을 넘는다. 그래서 정해진 순서대로 낱말 지시(`On “반 바퀴에서”, stop short, as if the key just jammed.`)만 빼고 질감은 남겼다(`trimmed: ["wordNote"]`). 결과 **231토큰**, 경고 0개. 원출력(§3)의 `wordNotes`는 그대로 보관한다. (3차 수정 전: 첫 후렴·브리지 문장이 없어 239토큰, `trimmed: []`)

**Lyrics · 가사**

```text
[Intro · 4 bars: single picked guitar notes]

[Verse 1 · 8 bars: picked guitar, long bass notes, rim clicks]
빈 트럭이 먼저 떠나고
나는 버스를 탔어
주머니 속 열쇠고리가
오늘따라 가벼워
반납한 건 하나뿐인데
손이 자꾸 세어 봐
내리는 곳을 지나쳐서
옛날 정류장에 섰어

[Chorus · 8 bars: short strummed chords, steady bass, light snare]
손이 먼저 기억해
셋째 계단 삐걱이는 소리
손이 먼저 기억해
아직 주머니 속 열쇠

[Verse 2 · 8 bars: picked guitar, long bass notes, rim clicks]
열쇠를 꽂아 돌려 봐도
반 바퀴에서 멈춰
문 너머 낯선 텔레비전
저녁 뉴스가 새어 나와
초인종 위에 붙은 이름
소리 내서 읽어 봐
열쇠를 고리에서 빼서
우편함에 넣고 왔어

[Bridge · 4 bars: single picked guitar notes, last beat empty]
계단 불이 꺼질 때까지
거기 서 있었어

[Final Chorus · 8 bars: ringing open guitar chords, walking bass, full kit; voice stays low and level]
손이 먼저 기억해
셋째 계단 삐걱이는 소리
손이 먼저 기억해
이제 빈 고리를 쥐고 가

[Outro · 2 bars: one band hit, ring out, silence]
```

이야기의 흐름: 벌스 1은 이삿짐 트럭을 보내고 버릇처럼 옛 정류장에 내리는 몸(가벼워진 열쇠고리, 세어 보는 손). 후렴은 몸이 먼저 기억하는 집(셋째 계단 소리)과 아직 주머니에 남은 여분 열쇠. 벌스 2에서 사건이 움직인다: 열쇠가 반 바퀴에서 멈추고, 문 너머 낯선 생활이 들리고, 열쇠를 고리에서 빼 우편함에 넣는다. 마지막 후렴은 같은 훅을 되풀이하되 4번째 줄이 ‘아직 주머니 속 열쇠’에서 ‘이제 빈 고리를 쥐고 가’로 바뀌어 의미가 닫힌다.

**Styles · 편곡**

```text
Korean melodic indie band rock. Clean electric guitar, fingerstyle bass, small live drum kit, light room ambience. Verses: picked guitar notes, long bass notes, rim clicks. First chorus: short strummed guitar chords, steady bass, light snare. Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests. Final chorus: ringing open guitar chords, walking bass, full kit with crash. Only the band grows. No distortion, power chords, synths, strings or key changes. Ending: one band hit, ring-out, silence.
```

**Human · 보컬 연출**

```text
Adult male mid-low chest voice, singing Korean almost spoken, plain and steady. Every chorus: same melody, low register and level; hold the vowels of “손이 먼저 기억해”. No belting, ad-libs or harmonies. Release the last word early.
```

검수 화면 오른쪽 설명(02 카드 세 칸): 처음 “기타는 한 음씩, 베이스는 긴 음, 드럼은 북 테두리 ‘딱’만 쳐요.” / 후렴 “기타가 짧게 코드를 긁고, 스네어가 가볍게 들어와요.” / 마지막 후렴 “기타 여섯 줄이 길게 울리고, 베이스가 음과 음 사이를 걸어 다니고, 심벌까지 쳐요. 목소리 높이와 크기는 첫 후렴과 같아요.” 검사 결과: ✓ 금지어 없음(`No …` 문장과 `never`가 앞선 절은 부정 지시로 건너뜀), ✓ BPM 충돌 없음(글에 BPM 숫자 없음), ✓ 엔진에 보낼 문구 231 / 248.

## 5. 세 칸이 같은 후렴을 지시하는지

| 지시 | Lyrics | Styles | Human |
|---|---|---|---|
| 벌스 반주 | `picked guitar, long bass notes, rim clicks` | `Verses: picked guitar notes, long bass notes, rim clicks.` | — |
| 첫 후렴 반주 | `[Chorus · 8 bars: short strummed chords, steady bass, light snare]` | `First chorus: short strummed guitar chords, steady bass, light snare.` | — |
| 브리지 반주와 끝 한 박 | `[Bridge · 4 bars: single picked guitar notes, last beat empty]` | `Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests.` (브리지 마지막 박에 보컬·악기 모두 새 소리 없음. 잔향을 자르라는 뜻은 아님) | — |
| 마지막 후렴 반주 | `ringing open guitar chords, walking bass, full kit` | `Final chorus: ringing open guitar chords, walking bass, full kit with crash.` · `Only the band grows.` | — |
| 마지막 후렴 보컬 | `voice stays low and level` | `Only the band grows.` | `Every chorus: same melody, low register and level; …` · `No belting, ad-libs or harmonies.` |
| 훅 반복 | 1·3번째 줄 `손이 먼저 기억해`, 두 후렴에서 1–3번째 줄 동일 | — | `Every chorus: same melody, low register and level; hold the vowels of “손이 먼저 기억해”.` |
| 두 번째 등장 변형 | 4번째 줄만 `아직 주머니 속 열쇠` → `이제 빈 고리를 쥐고 가` | — | — (선율 변화를 요구하지 않음) |
| 엔딩 | `[Outro · 2 bars: one band hit, ring out, silence]` | `Ending: one band hit, ring-out, silence.` | `Release the last word early.` |
| 금지 | 소괄호·대문자 없음 | `No distortion, power chords, synths, strings or key changes.` | 벨팅·애드리브·화음 금지(고음은 ‘low register’가 맡음) |

서로 반대되는 지시가 없다. 과거 `song-generator.js` 프롬프트가 요구하던 ‘마지막 후렴의 한 낱말에서 작은 표현 변화’는 band-lift에 없으므로 넣지 않았다. 길이 예산 때문에 빠질 수 있는 것은 낱말 지시와 질감뿐이며, 위 표의 지시는 모두 [02의 ‘필수’](02-catalog.md#컨셉-문장)라 빠지지 않는다. Lyrics 열의 상세 헤더는 검수 화면·TXT·SUNO 복사에만 쓰이고, 엔진에는 `[Chorus]`처럼 구간 이름만 간다(§7). 그래서 엔진에 닿는 편곡 지시는 Styles 열이다.

## 6. 검수 화면에서 한 줄 수정 (v2 · 직접 고침)

사용자가 벌스 1의 6번째 줄을 고친다. 다른 글자와 설정은 그대로다.

```diff
 반납한 건 하나뿐인데
-손이 자꾸 세어 봐
+괜히 한 번 흔들어 봐
 내리는 곳을 지나쳐서
```

- 고친 줄은 8음절로 범위(7–10) 안이라 경고가 없다. 가사는 DiT 텍스트 입력에 들어가지 않으므로 토큰 수(231)는 그대로다. 가사 입력은 전송용 가사(헤더는 구간 이름만, §7) 기준 297토큰(한도 2000).
- 편집 버퍼에 400ms 뒤 저장된다. ‘ACE-Step으로 한 곡 생성’을 누르면 [03 Q3](03-engineering.md#q3-연타-두-탭-응답-유실-생성-중-새로고침) 3단계(검사)와 4단계(`/health`)를 통과한 뒤 5단계에서 버퍼가 v2(`kind: edit`, `parentId`: v1, brief는 v1과 같음)로 커밋되고, 같은 `transact` 안에서 v2의 테이크 1이 `submitting`으로 예약된다. 주소는 `#/review/{v2}`로 바뀐 뒤 `#/take/{테이크 1}`로 간다.
- v1은 버전 목록에 남는다. 테이크 1의 ‘이 테이크에 쓴 초안’에는 고친 줄이 보인다.

## 7. ACE-Step 요청

`AceClient.buildPayload(v2)`의 결과이며 `POST http://127.0.0.1:8019/release_task`의 본문이다. A-08은 이 객체와 글자까지 같은지, `lyrics`의 Verse 1 여섯 번째 노래 줄이 `괜히 한 번 흔들어 봐`이고 `손이 자꾸 세어 봐`가 어디에도 없는지, `prompt === engineCaption(v2)`인지 본다. `lyrics`는 §4·§6의 검수용 Lyrics에서 앱의 구간 헤더만 `[Verse 1]`처럼 구간 이름으로 줄인 것이다(`engineLyrics`, [03 §세 층](03-engineering.md#세-층을-구분한다)). 마디 수와 연주·보컬 큐는 가사처럼 불리므로 보내지 않고, 편곡 방향은 `prompt`가 전한다. `prompt`에는 첫 후렴(`First chorus: …`), 브리지와 마지막 한 박 쉼(`Bridge: … last beat rests.`), 마지막 후렴(`Final chorus: …`, `Only the band grows.`)이 이 순서로 있다. 검수창·버전에는 상세 헤더가 남는다.

```json
{
  "prompt": "Korean melodic indie band rock. Clean electric guitar, fingerstyle bass, small live drum kit, light room ambience. Verses: picked guitar notes, long bass notes, rim clicks. First chorus: short strummed guitar chords, steady bass, light snare. Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests. Final chorus: ringing open guitar chords, walking bass, full kit with crash. Only the band grows. No distortion, power chords, synths, strings or key changes. Ending: one band hit, ring-out, silence.\n\nAdult male mid-low chest voice, singing Korean almost spoken, plain and steady. Every chorus: same melody, low register and level; hold the vowels of “손이 먼저 기억해”. No belting, ad-libs or harmonies. Release the last word early.",
  "lyrics": "[Intro]\n\n[Verse 1]\n빈 트럭이 먼저 떠나고\n나는 버스를 탔어\n주머니 속 열쇠고리가\n오늘따라 가벼워\n반납한 건 하나뿐인데\n괜히 한 번 흔들어 봐\n내리는 곳을 지나쳐서\n옛날 정류장에 섰어\n\n[Chorus]\n손이 먼저 기억해\n셋째 계단 삐걱이는 소리\n손이 먼저 기억해\n아직 주머니 속 열쇠\n\n[Verse 2]\n열쇠를 꽂아 돌려 봐도\n반 바퀴에서 멈춰\n문 너머 낯선 텔레비전\n저녁 뉴스가 새어 나와\n초인종 위에 붙은 이름\n소리 내서 읽어 봐\n열쇠를 고리에서 빼서\n우편함에 넣고 왔어\n\n[Bridge]\n계단 불이 꺼질 때까지\n거기 서 있었어\n\n[Final Chorus]\n손이 먼저 기억해\n셋째 계단 삐걱이는 소리\n손이 먼저 기억해\n이제 빈 고리를 쥐고 가\n\n[Outro]",
  "bpm": 88,
  "key_scale": "G major",
  "time_signature": "4",
  "vocal_language": "ko",
  "audio_duration": 117,
  "audio_format": "wav",
  "batch_size": 1,
  "thinking": true,
  "inference_steps": 50,
  "guidance_scale": 7.0,
  "shift": 1.0,
  "use_cot_caption": false,
  "use_cot_language": false
}
```

### 서버가 이 요청으로 만드는 DiT 텍스트 입력 (재구성)

[03 §서버 코드에서 확인한 사실](03-engineering.md#서버-코드에서-확인한-사실)의 템플릿에 지시문, 위 `prompt`, 메타를 넣은 글이다. 앱의 `DitTokens.ditText()`가 이 글을 만들어야 하고(A-19), 실제 서버 로그와 같은지는 V-10에서 본다.

```text
# Instruction
Fill the audio semantic mask based on the given conditions:

# Caption
Korean melodic indie band rock. Clean electric guitar, fingerstyle bass, small live drum kit, light room ambience. Verses: picked guitar notes, long bass notes, rim clicks. First chorus: short strummed guitar chords, steady bass, light snare. Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests. Final chorus: ringing open guitar chords, walking bass, full kit with crash. Only the band grows. No distortion, power chords, synths, strings or key changes. Ending: one band hit, ring-out, silence.

Adult male mid-low chest voice, singing Korean almost spoken, plain and steady. Every chorus: same melody, low register and level; hold the vowels of “손이 먼저 기억해”. No belting, ad-libs or harmonies. Release the last word early.

# Metas
- bpm: 88
- timesignature: 4
- keyscale: G major
- duration: 117 seconds
<|endoftext|>
```

재현 방법: 위 글을 `t`라 할 때 `.ace-step/.mac-venv/bin/python -I -c` 안에서 `AutoTokenizer.from_pretrained('.ace-step/checkpoints/Qwen3-Embedding-0.6B')`로 불러 `len(tok(t).input_ids)`를 센다(기본 `add_special_tokens=True`, 후처리가 끝에 `<|endoftext|>` 하나를 더 붙임). 결과 **231토큰**(3차 수정 전 239), 한도 256·차단 기준 248 이하. 이 중 지시문·제목·메타·끝 표시가 55토큰, Styles 121, Human 55, 둘 사이 빈 줄과 나머지가 0토큰이다(세 부분을 따로 세면 합이 같다. `tools/count-dit-tokens.py`로 독립 측정). 메타 문자열 `- bpm: 88\n- timesignature: 4\n- keyscale: G major\n- duration: 117 seconds\n`은 서버 코드(`_build_metadata_dict`, `_dict_to_meta_string`)를 읽어 정한 **가정**이며, 서버가 다르게 적어도 8토큰 여유 안이면 잘리지 않는다. 가사 입력 `# Languages\nko\n\n# Lyric\n{lyrics}<|endoftext|>`은 297토큰이다(전송용 가사, 이전 상세 헤더 기준 398).

## 8. 보관한 테이크

제출 응답(`code: 200`, `data.task_id`)을 받으면 `queued`, 조회 결과 status 1이면 `succeeded`가 된다. 완료 뒤 저장 값:

```json
{
  "id": "t-…",
  "songId": "s-…",
  "revisionId": "r-…(v2)",
  "n": 1,
  "status": "succeeded",
  "ownerTabId": "tab-…",
  "payload": "(위 §7 객체 그대로)",
  "ditTokens": 231,
  "submittedAt": 0,
  "taskId": "(서버가 준 task_id)",
  "queuePositionAtSubmit": 1,
  "lastCheckedAt": 0,
  "netFailures": 0,
  "emptyResults": 0,
  "lastProgress": 1.0,
  "progressChangedAt": 0,
  "result": {
    "url": "http://127.0.0.1:8019/v1/audio?path=…/api_audio/….wav",
    "seed": "(캐시 경로에 seed_value가 있으면 그 값)",
    "metas": {
      "bpm": 88,
      "duration": 117,
      "keyscale": "G major",
      "timesignature": "4"
    }
  },
  "error": null,
  "debug": {
    "lastProgressText": ""
  },
  "finishedAt": 0,
  "abandonedAt": null
}
```

`result.url`은 결과 첫 항목의 `file`을 `http://127.0.0.1:8019` 기준으로 푼 값이다. WAV 저장 파일명은 `손에 익은 문-테이크1-{takeId}.wav`. ‘이 테이크에 쓴 초안’은 `payload`를 그대로 보여주므로 §7과 글자까지 같다(A-20, B-09).

## 9. 토큰 초과 편집본 (차단되어야 하는 예)

v2에서 사용자가 Human 끝에 아래 문장을 덧붙였다고 하자.

```text
In the final chorus, let the guitar ring wide like a door swinging open in the wind while the drums hit a little harder every bar.
```

- DiT 텍스트 입력이 **259토큰**이 된다(`tools/count-dit-tokens.py`와 앱 계수기 측정, 3차 수정 전 267). 두 가지를 따로 본다. ① 248을 넘으므로 앱이 차단한다. ② 256을 넘으므로 서버는 앞 256토큰만 쓴다. 지금 잘리는 곳은 `- duration: 117 seconds` 줄 바로 뒤의 줄바꿈과 끝 표시(`\n<|endoftext|>`)다. duration 줄 자체는 남는다(267일 때는 duration 줄 전체가 잘렸다). 덧붙인 문장이 더 길면 그다음으로 메타 줄, Human 끝이 차례로 잘린다.
- 앱의 동작: 토큰 표시가 `259 / 248`로 빨갛게 바뀌고 차단 항목이 뜬다. 생성 버튼을 눌러도 3단계에서 멈추며 요청도, 버전도, 테이크도 생기지 않는다. 앱은 덧붙인 문장을 지우지 않는다. 사용자가 문장을 줄이거나 [이 초안의 기본 문장으로 되돌리기]를 누르면(Styles·Human이 §4로 돌아감) 다시 248 이하가 되어 생성할 수 있다.
- 이 편집본은 `tests/fixtures/dit-token-counts.json`에 Python 측정값과 함께 넣어 A-19·A-21의 입력으로 쓴다.

## 10. 요청으로 전달되는 것과 들어 봐야 아는 것

| 텍스트로 전달·자동 확인할 수 있는 것 | 실제 음원을 들어야 판단할 수 있는 것 |
|---|---|
| 구간 순서·마디 수, BPM 88, G major, 4/4, 117초 | 실제 빠르기가 88로 들리는지, 구간이 이론 위치(아래 표) 근처에 오는지 |
| 악기 이름과 구간별 연주 지시(Styles), 구간 이름과 순서(Lyrics) | 기타가 맑은 톤인지, 베이스가 손가락 연주로 들리는지, 드럼이 작은 세트인지 |
| 첫 후렴 편성 지시 (`First chorus: …`) | 첫 후렴에서 기타가 짧게 코드를 긁고, 베이스가 일정하고, 스네어가 가볍게 들리는지 |
| 마지막 후렴 반주 확대 지시 (세 칸 일치) | 마지막 후렴이 실제로 넓고 길고 촘촘해졌는지 |
| 보컬 유지·금지 지시 (세 칸 일치) | 보컬이 같은 높이·세기로 남았는지, 고음·벨팅·화음이 생기지 않았는지 |
| 훅 줄이 같은 글자로 네 번 놓임 | 네 번이 같은 선율로 불려 기억에 남는지 |
| 고친 한 줄이 요청에 들어감 | 고친 줄이 빠지거나 뭉개지지 않고 들리는지, 한국어 발음 |
| 브리지 단음 기타와 마지막 박 쉼(Styles `Bridge: … last beat rests.`), 끝 울림 후 정적 | 브리지에 보컬과 기타 단음만 남는지, 마지막 한 박에 새 소리가 없는지(잔향은 남아도 됨), 페이드아웃 없이 끝나는지 |
| DiT 텍스트 입력 231토큰(잘림 없음) | 줄인 문장으로도 지시가 들리는지(이전판보다 지시가 약해지지 않았는지) |

## 11. 청취 확인 위치

검사 내용과 실패 시 고칠 곳은 [04 §청취 검사](04-delivery.md#청취-검사)가 기준이다. 아래는 이 곡에서 찾아 들을 이론 위치다. 실제 음원은 몇 초 어긋날 수 있으므로 파형과 가사로 구간 시작을 찾는다.

| 구간 | 이론 위치 | 들을 검사 |
|---|---|---|
| Intro | 0:00–0:11 | L-01 |
| Verse 1 | 0:11–0:33 | L-01, L-02(비교 기준), L-06, R-02(고친 줄은 약 0:24) |
| Chorus | 0:33–0:54 | L-03(비교 기준), L-04, L-05 |
| Verse 2 | 0:54–1:16 | L-05 |
| Bridge | 1:16–1:27 | L-05, R-03(마지막 박 약 1:26. 3차부터 Styles로도 전달) |
| Final Chorus | 1:27–1:49 | L-02, L-03, L-04, R-01 |
| Outro | 1:49–1:54 (+2초 울림) | L-07, R-04 |

## 12. intimate · 바로 곁에서 (짧은 예시)

같은 이야기와 목소리로 컨셉만 바꾼 결과다. 말투는 intimate 기본값 ‘숨이 섞인 작은 목소리’(`soft-breath`)로 바뀐다(사용자가 말투를 고른 적이 없으므로).

| 구간 | 태그 줄 (Lyrics 큐) | 이론 위치 |
|---|---|---|
| intro | `[Intro · 2 bars: single picked guitar notes]` | 0:00–0:06 |
| verse1 | `[Verse 1 · 8 bars: single picked guitar notes]` | 0:06–0:27 |
| hook | `[Hook · 4 bars: picked guitar, long bass notes, rim clicks, only guitar between lines]` | 0:27–0:38 |
| verse2 | `[Verse 2 · 8 bars: single picked guitar notes]` | 0:38–1:00 |
| finalHook | `[Final Hook · 4 bars: picked guitar, long bass notes, rim clicks, only guitar between lines; same small voice]` | 1:00–1:11 |
| outro | `[Outro · 2 bars: one guitar note rings out]` | 1:11–1:17 |

길이 28마디 → `ceil(28 × 4 × 60 / 88) + 2 = 79`초. 예시 훅(테스트 데이터): A `문이 낯설어`, y `열쇠만 아직 그대로`, y2 `열쇠만 아직 손안에`.

**정답 범위**: 이 절에 적힌 태그 줄과 순서, 훅 A·y·y2, Styles, Human은 A-05의 글자 단위 정답이다. 벌스 줄은 여기 적지 않으므로 테스트 전용 raw(`tests/fixtures/reference/indie-band--intimate.json`)에서 만들고, 그 줄이 Verse 1·Verse 2 태그 아래에 순서대로 놓였는지만 따로 확인한다. 실제 AI 초안(B-13)은 낱말 지시·질감·`trimmed`가 달라질 수 있다.

**Styles · 편곡** (질감 ① 유지)

```text
Korean melodic indie band rock. Clean electric guitar, fingerstyle bass, small live drum kit, light room ambience. Verses: one clean guitar picking single notes, nothing else. Hooks: picked guitar notes, long bass notes, rim clicks; only guitar between sung lines. It never builds; the last hook stays as small as the first. No distortion, power chords, synths, strings or key changes. Ending: one guitar note left ringing, then silence.
```

**Human · 보컬 연출** (기본 말투, 낱말 지시 없음)

```text
Adult male mid-low chest voice, singing Korean close and soft, with audible breath. Hooks: same pitch as the verses, hold “문이 낯설어”, rest after each line. Final hook: same size; only the last word changes. No belting, high notes, ad-libs or harmonies. Stop before the last guitar note.
```

DiT 텍스트 입력 **223토큰**(측정, 메타 `- duration: 79 seconds`).

엔진 caption의 핵심 지시: `Verses: one clean guitar picking single notes, nothing else.`(벌스는 기타 하나) · `only guitar between sung lines`(훅 줄 사이 빈 마디) · `It never builds; the last hook stays as small as the first.`(끝까지 작음) · `Final hook: same size; only the last word changes.`(변형 규칙) · `Ending: one guitar note left ringing, then silence.`

**들어가면 실패하는 문장** (A-04·A-05가 세 칸과 `prompt`에서 찾으면 실패):

- `Bridge`, `Final chorus`, `Chorus:` — intimate에는 없는 구간
- `ringing open`, `walking bass`, `crash`, `full kit` — 단계 3 문장. intimate는 단계 0–1만 쓴다
- `answer`, `stops for one beat` — pulse 장치
- `grow`, `lift` (부정문 밖) — 끝까지 작아야 한다

## 13. pulse · 리듬을 타고 (짧은 예시)

같은 이야기와 목소리로 컨셉만 바꾼 결과다. 말투는 pulse 기본값 ‘또박또박 박자에 맞춰’(`on-beat`). Bridge가 없고, 대답은 노래가 아니라 기타가 한다.

| 구간 | 태그 줄 (Lyrics 큐) | 이론 위치 |
|---|---|---|
| intro | `[Intro · 2 bars: bass and drums only]` | 0:00–0:06 |
| hookOpen | `[Hook · 4 bars: short strummed chords, steady bass, light snare]` | 0:06–0:16 |
| verse1 | `[Verse · 8 bars: short strummed chords, steady bass, light snare]` | 0:16–0:38 |
| chorus | `[Chorus · 8 bars: short strummed chords, steady bass, light snare, two muted guitar strums answer each line]` | 0:38–1:00 |
| break | `[Break · 4 bars: bass and drums only, band stops for one beat]` | 1:00–1:11 |
| finalChorus | `[Final Chorus · 8 bars: short strummed chords, steady bass, light snare, two muted guitar strums answer each line]` | 1:11–1:33 |
| outro | `[Outro · 2 bars: one last guitar answer, dead stop]` | 1:33–1:39 |

길이 36마디 → `ceil(36 × 4 × 60 / 88) + 2 = 101`초. 예시 훅(테스트 데이터): A `열쇠가 안 돌아`, b `문 너머 남의 집`, b2 `이제 내 집 아냐`.

**정답 범위**: §12와 같다. 태그 줄과 순서, 훅 A·b·b2, Styles, Human이 글자 단위 정답이고, 벌스 줄은 테스트 전용 raw(`indie-band--pulse.json`)로 슬롯 배치만 확인한다.

**Styles · 편곡** (질감 ① 유지)

```text
Korean melodic indie band rock. Clean electric guitar, fingerstyle bass, small live drum kit, light room ambience. Intro and break: bass and drums only. Elsewhere: short strummed guitar chords, steady bass, light snare. Choruses: two muted guitar strums answer each sung line. The break ends as the band stops for one beat. No build-up. No distortion, power chords, synths, strings or key changes. Ending: one last guitar answer, then a dead stop.
```

**Human · 보컬 연출** (기본 말투, 낱말 지시 없음)

```text
Adult male mid-low chest voice, singing Korean short clipped phrases, crisp consonants. Choruses: “열쇠가 안 돌아” short and ahead of the beat, then a bar for the guitar. Final chorus: only the last line changes. No belting, ad-libs, harmonies or held notes. Stop dead with the band.
```

DiT 텍스트 입력 **233토큰**(측정, 메타 `- duration: 101 seconds`).

엔진 caption의 핵심 지시: `Intro and break: bass and drums only.` · `Choruses: two muted guitar strums answer each sung line.`(기타 대답) · `The break ends as the band stops for one beat.`(정지) · `No build-up.` · `Choruses: “열쇠가 안 돌아” short and ahead of the beat, then a bar for the guitar.` · `Ending: one last guitar answer, then a dead stop.`

**들어가면 실패하는 문장** (A-04·A-05가 세 칸과 `prompt`에서 찾으면 실패):

- `Bridge`, `quieter` — pulse에는 없는 구간과 지시
- `rim clicks`, `single notes`, `ringing open`, `crash` — pulse가 쓰지 않는 단계(0·1·3) 문장
- `grow`, `lift`, `opens` (부정문 밖) — 편성 단계가 처음부터 끝까지 같아야 한다
- Lyrics의 노래 줄 안에 `(착 착)` 같은 소괄호 대답 — 대답은 악기 큐로만

## 세 예시를 나란히: 무엇이 달라야 하나

| | intimate | pulse | band-lift |
|---|---|---|---|
| 첫 노래 구간 반주 | 기타 단음만(단계 0) | 짧은 스트로크·베이스 8분·스네어(단계 2) | 기타 단음·긴 베이스·림(단계 1) |
| 후렴 반주 | 단계 1 + 줄 사이 기타만 | 단계 2 + 기타 대답 | 단계 2 |
| 마지막 반주 | 후렴과 같음(단계 1) | 후렴과 같음(단계 2), 앞에 브레이크와 정지 | 단계 3(개방현·걷는 베이스·크래시) |
| 엔딩 | 기타 한 음 울림 | 기타 대답 한 번, 바로 멈춤 | 다 같이 한 번 치고 울림 |
| 길이 | 79초 | 101초 | 117초 |
| DiT 텍스트 입력 | 223 | 233 | 231 |
