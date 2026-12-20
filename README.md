<div align="center">

<h1>AI LP</h1>

<p><b>이야기를 적으면, 한 장의 앨범이 됩니다.</b><br>앨범 기획부터 가사, 노래, 마스터링까지 이어지는 앨범 스튜디오입니다.</p>

<a href="https://yongjin-gil.github.io/ai-lp/"><img src="showcase/readme/turntable.gif" width="820" alt="턴테이블에서 노래에 맞춰 가사가 나오는 화면"></a>

<h3><a href="https://yongjin-gil.github.io/ai-lp/">▶ 만든 앨범 들어 보기</a> &nbsp;·&nbsp; <a href="#실행하기">실행하기</a></h3>

</div>

앨범에 담고 싶은 이야기 한 문단을 적으면 앨범 기획, 곡마다의 가사, 노래, 음량을 맞춘 마스터, 가사집과 표지까지 한 프로그램 안에서 만듭니다.

- **듣는 사이트:** `room.html`(음악실), `turntable.html`(턴테이블). 완성한 앨범을 듣기만 합니다. ([저장소](https://github.com/Yongjin-Gil/ai-lp))
- **만드는 사이트(스튜디오):** `studio.html`(첫 화면), `album.html`(새 앨범), `index.html`(한 곡). 가사를 고치고 노래를 골라 앨범으로 묶습니다.

## 이 프로그램으로 만든 앨범
표지를 누르면 바로 들을 수 있습니다.

<table>
<tr>
<td align="center" width="33%"><a href="https://yongjin-gil.github.io/ai-lp/turntable.html#a-mxtzbzkghlsa"><img src="showcase/readme/neo-soul.jpg" width="250" alt="우리의 사소한 기적 앨범 표지"></a><br><b>우리의 사소한 기적</b><br><sub>네오 소울 · 5곡</sub></td>
<td align="center" width="33%"><a href="https://yongjin-gil.github.io/ai-lp/turntable.html#a-mxtzbzkhwy65"><img src="showcase/readme/alt-rock.jpg" width="250" alt="다시 켜지는 불빛 앨범 표지"></a><br><b>다시 켜지는 불빛</b><br><sub>얼터너티브 록 · 5곡</sub></td>
<td align="center" width="33%"><a href="https://yongjin-gil.github.io/ai-lp/turntable.html#a-mxtzbzkh129w"><img src="showcase/readme/indie-band.jpg" width="250" alt="마지막 합주곡 앨범 표지"></a><br><b>마지막 합주곡</b><br><sub>기타 밴드 · 6곡</sub></td>
</tr>
<tr>
<td align="center" width="33%"><a href="https://yongjin-gil.github.io/ai-lp/turntable.html#a-mxtzbzk8hcf6"><img src="showcase/readme/piano-ballad.jpg" width="250" alt="우산 아래 머문 시간 앨범 표지"></a><br><b>우산 아래 머문 시간</b><br><sub>피아노 발라드 · 6곡</sub></td>
<td align="center" width="33%"><a href="https://yongjin-gil.github.io/ai-lp/turntable.html#a-mxtzbzkajwge"><img src="showcase/readme/synth-pop.jpg" width="250" alt="여름밤, 너와 나의 거리 앨범 표지"></a><br><b>여름밤, 너와 나의 거리</b><br><sub>신스 팝 · 6곡</sub></td>
<td align="center" width="33%"><a href="https://yongjin-gil.github.io/ai-lp/turntable.html#a-mxtzbzkf8phe"><img src="showcase/readme/guitar-rap.jpg" width="250" alt="원룸의 일기장 앨범 표지"></a><br><b>원룸의 일기장</b><br><sub>기타 랩 · 6곡</sub></td>
</tr>
</table>

## 만드는 화면
![스튜디오 첫 화면](showcase/readme/studio.jpg)

## 무엇을 하나요
| 단계 | 하는 일 | 걸리는 시간 |
|---|---|---|
| 기획 | 앨범 제목, 곡 순서, 곡마다의 장면·빠르기·조를 짭니다. 곡끼리 흐름과 훅이 겹치지 않게 검토합니다. | 약 2분 |
| 가사 | 곡마다 계획 → 훅 후보 → 가사 → 검토 → 다듬기의 단계로 씁니다. 랩/힙합은 벌스를 각운 있는 랩으로 씁니다. | 곡당 1~2분 |
| 노래 | 장르 데이터로 편곡 지시문을 만들고 음악 모델이 노래를 부릅니다. 곡마다 여러 버전을 만들고, 직접 들어 하나를 고릅니다. | 곡당 5~7분 |
| 완성 | -14 LUFS로 음량을 맞추고 끝을 페이드한 뒤, 가사집·표지와 함께 ZIP으로 묶습니다. | 앨범당 30초 |
| 듣기 | 턴테이블 화면에서 A면·B면으로 듣습니다. 바늘, 판 잡음, 따뜻한 음색을 흉내 냅니다. | — |

- **장르:** 6개 장르, 18가지 소리(피아노 발라드, 신스 팝, 붐뱁, 네오 소울, 드림 팝, 얼터너티브 록 등)
- **곡의 흐름:** 바로 곁에서(끝까지 작게) · 리듬을 타고 · 마지막에 활짝. 18 × 3 = 54가지 조합
- **노래 분위기:** 사랑, 이별, 인생·위로, 드라마 OST

## 구조
```mermaid
flowchart LR
  U[이야기 한 문단] --> P[기획<br/>Gemma 4 31B]
  P --> L[가사<br/>Gemma 4 31B]
  C[(장르 데이터<br/>genre-catalog.js)] --> B[SongBrief<br/>빠르기·조·구간·편곡 지시]
  P --> B
  B --> L
  B --> M[노래<br/>ACE-Step 1.5 XL-sft<br/>+ 5Hz LM 4B]
  L --> M
  M --> F[완성<br/>ffmpeg -14 LUFS]
  F --> Z[ZIP · 가사집 · 표지]
  F --> T[턴테이블]
```

- **장르를 데이터로:** 장르마다 악기 단계(혼자 → 전체), 대답하는 소리, 피할 것, 금지어를 적어 두고, 곡의 흐름(처음·후렴·마지막)과 엮어 엔진에 보낼 한 문장을 만듭니다. 문장 길이 한도(240 토큰)와 금지어는 테스트가 지킵니다.
- **곡 길이:** 빠른 곡과 6/8 곡도 1분 50초~3분 30초가 되도록 마디 수를 정수배로 늘립니다.
- **오래 걸리는 일의 대기열:** 서버(`server/`)가 기획·가사·노래를 차례로 처리합니다. 서버를 다시 켜도 하던 일을 이어 가고, 음악 엔진이 도중에 꺼지면 다시 켜서 그 곡을 처음부터 다시 만듭니다.
- **화면:** 프레임워크 없는 HTML·CSS·JS. 첫 화면은 LP 카페 사진, 앨범 표지는 AI로 만든 그림 위에 제목을 얹은 SVG, 턴테이블은 그림과 SVG를 겹쳐 움직입니다.

## 쓴 모델과 도구
| 역할 | 이름 | 라이선스 |
|---|---|---|
| 기획·가사 | Gemma 4 31B (MLX 4bit, `mlx_lm`) | Apache 2.0 |
| 노래 | ACE-Step 1.5 XL-sft + 5Hz LM 4B | MIT |
| 마스터링 | ffmpeg (loudnorm) | LGPL/GPL |
| 문장 길이 세기 | Qwen3 토크나이저 | Apache 2.0 |

자세한 내용은 [docs/licenses.md](docs/licenses.md)에 있습니다.

## 실행하기
필요한 것: macOS(Apple Silicon, 메모리 64GB 이상 권장), Node 22, Python 3.11, ffmpeg, 모델 파일 약 55GB.

1. 모델과 실행 환경을 준비합니다. 명령은 [docs/WORKING.md](docs/WORKING.md)의 "노래까지 만들려면"에 있습니다.
2. `node tools/check-setup.cjs`로 빠진 것이 없는지 확인합니다.
3. `앨범 만들기 실행.command`를 더블클릭합니다. 스튜디오가 열리고, 가사 작성기와 음악 엔진도 함께 켜집니다.
4. "새 앨범 만들기"나 "한 곡 만들기"를 누르고 이야기를 적습니다.

모델 없이 화면만 보려면 `node server/server.cjs --open --no-engines`로 켭니다.

## 듣는 사이트 만들기
앱에서 "앨범 완성하기"를 마친 앨범으로 정적 사이트를 `site/`에 만듭니다. 이 폴더는 따로 관리하는 저장소입니다.
```bash
node tools/build-showcase.cjs --repo https://github.com/Yongjin-Gil/ai-lp-studio
```
앨범 원본 없이 화면과 글만 고쳤다면 `--pages`를 붙입니다. 노래와 앨범 정보는 그대로 두고 나머지만 바꿉니다.
```bash
node tools/build-showcase.cjs --pages
```

## 테스트
```bash
node --test tests/*.cjs
```
장르 데이터의 무결성과 문장 길이, 곡 길이, 가사 검사, 대기열(재시작·엔진 꺼짐), 마스터링·ZIP을 확인합니다.

## 폴더
| 경로 | 내용 |
|---|---|
| `studio.*` | 만드는 사이트 · 스튜디오 첫 화면 |
| `album.html`, `album-app.js`, `album-planner.js` | 만드는 사이트 · 새 앨범 |
| `index.html`, `song-app.js`, `song-store.js` | 만드는 사이트 · 한 곡 |
| `room.*`, `cafe.css`, `turntable.*`, `lp-cover.js` | 듣는 사이트 · 음악실, 턴테이블, 앨범 표지 |
| `genre-catalog.js`, `song-brief.js`, `song-generator.js` | 장르 데이터 → 편곡 지시 |
| `lyric-writer.js` | 가사 작성 단계 |
| `server/` | 대기열, 엔진 관리, 완성(마스터링·ZIP) |
| `showcase/` | 장르 샘플, 제작 기록, 가사 시각, 메이킹 필름 |
| `tools/` | 듣는 사이트 만들기, 준비 상태 확인, 가사 시각 재기 |
| `beat-studio.html`, `app.js`, `engine.js` | 처음에 만든 8마디 비트 편집기 |
| `docs/` | 이어서 작업하기, 라이선스, Discussion |
