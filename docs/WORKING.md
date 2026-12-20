# 다른 컴퓨터에서 이어서 작업하기

화면, 글, 코드를 고치고 듣는 사이트에 반영하는 방법입니다. AI 모델과 노래 원본은 필요 없습니다.
필요한 것: Git, [Node 22](https://nodejs.org/) (전체 테스트에는 ffmpeg도)

## 처음 한 번
듣는 사이트를 만드는 프로그램 안의 `site/` 폴더로 받습니다.
```bash
git clone https://github.com/Yongjin-Gil/ai-lp-studio.git
cd ai-lp-studio
git clone https://github.com/Yongjin-Gil/ai-lp.git site
```
커밋에는 Git에 설정한 이메일이 공개됩니다. 실제 이메일을 숨기려면 GitHub 설정의 Emails에 나오는 `…@users.noreply.github.com` 주소를 두 저장소에 넣습니다.
```bash
git config user.email "<비공개용 주소>"
git -C site config user.email "<비공개용 주소>"
```

## 작업할 때마다
**1. 시작할 때 최신 내용을 받습니다.**
```bash
git pull
git -C site pull
```

**2. `ai-lp-studio`의 파일을 고치고 화면을 봅니다.** `site/` 안의 파일은 직접 고치지 않습니다.
```bash
node tools/build-showcase.cjs --pages
python3 -m http.server 8000 -d site
```
`http://localhost:8000/`에서 듣는 사이트가 노래까지 열립니다. 만드는 화면은 `node server/server.cjs --no-engines`를 켜고 `http://localhost:8123/studio.html`에서 봅니다. 앨범 목록은 비어 있는 것이 정상입니다.

**3. 테스트합니다.**
```bash
node --test tests/*.cjs
```

**4. 두 저장소에 각각 올립니다.**
```bash
git add -A && git commit -m "바꾼 내용" && git push
git -C site add -A && git -C site commit -m "바꾼 내용" && git -C site push
```
듣는 사이트는 올린 뒤 1~2분이 지나면 https://yongjin-gil.github.io/ai-lp/ 에 반영됩니다.

## 어디를 고치나요
| 고칠 것 | 파일 |
|---|---|
| 듣는 사이트 첫 화면 | `room.html`, `room.js`, `room.css`, `cafe.css` |
| 턴테이블 | `turntable.html`, `turntable.js`, `turntable.css` |
| Discussion 글 | `docs/discussion.md` |
| 듣는 사이트의 설명서 | `tools/site-readme.md` |
| 만드는 화면 | `studio.*`, `album.html`, `album-app.js`, `index.html`, `song-app.js` |

## 지킬 것
- `--pages`를 빼고 실행하면 앨범 원본으로 노래까지 다시 만듭니다. 원본이 없는 컴퓨터에서는 항상 `--pages`를 붙입니다.
- 소개 글을 고칠 때 앨범 수와 곡 수를 사이트, Discussion, 메이킹 필름에서 똑같이 맞춥니다.
- 새 폴더를 올리려면 `.gitignore`에 더해야 합니다. 노래 원본과 모델이 실수로 올라가지 않게 막아 두었습니다.

---

## 참고: 노래까지 만들려면
macOS Apple Silicon에서만 동작합니다. 다 받으면 약 55GB입니다.

```bash
python3.11 -m venv .llm/venv
.llm/venv/bin/pip install mlx-lm==0.32.2
.llm/venv/bin/hf download mlx-community/gemma-4-31b-it-4bit --local-dir .llm/models/gemma4-31b
```
```bash
git clone https://github.com/ACE-Step/ACE-Step-1.5.git .ace-step
cd .ace-step
git checkout ca1e85fe9430179831e6bc6be790c332190a3866
UV_PROJECT_ENVIRONMENT=.mac-venv uv sync --python 3.11
.mac-venv/bin/acestep-download
.mac-venv/bin/acestep-download --model acestep-v15-xl-sft
.mac-venv/bin/acestep-download --model acestep-5Hz-lm-4B
```
[uv](https://docs.astral.sh/uv/)가 필요합니다. 마지막에 `node tools/check-setup.cjs`로 확인합니다.

만들던 앨범을 이어서 고치려면 `albums/` 폴더(약 5GB)도 직접 복사해야 합니다.
