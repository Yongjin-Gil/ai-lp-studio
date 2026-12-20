# AI LP · 듣는 사이트

> 이야기를 적으면, 한 장의 앨범이 됩니다.

AI로 만든 앨범 6장, 34곡을 턴테이블에서 듣는 정적 사이트입니다. 노래에 맞춰 가사가 나오고, A면이 끝나면 판을 뒤집습니다. 만드는 과정과 2분 31초 메이킹 필름도 볼 수 있습니다.

**들어 보기: https://yongjin-gil.github.io/ai-lp/**

![AI LP](og.png)

## 만드는 프로그램
앨범 기획, 가사, 노래, 마스터링을 하는 프로그램은 다른 저장소에 있습니다: {{REPO}}

## 열어 보기
```bash
python3 -m http.server 8000
```
브라우저에서 `http://localhost:8000/`을 엽니다.

## 파일을 직접 고치지 마세요
이 저장소의 파일은 만드는 프로그램의 `tools/build-showcase.cjs`가 만듭니다. 여기서 고친 내용은 다음에 사이트를 만들 때 사라집니다. 이 글의 원본도 그 저장소의 `tools/site-readme.md`입니다.

## 출처
- 가사 Gemma 4 31B · 노래 ACE-Step 1.5 · 마무리 FFmpeg
- 노래와 앨범 표지는 AI로 만들었습니다.
- 카페 사진(Unsplash): [hamtom](https://unsplash.com/photos/sRrgfw5HnxI), [Fatemeh Rz](https://unsplash.com/photos/JHEGJTvatps), [X F](https://unsplash.com/photos/pPhRZSm0g44), [Vladislav Bogutski](https://unsplash.com/photos/8KByBVAm1nM)
