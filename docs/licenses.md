# 라이선스 확인 (2026-12-20)

법률 자문이 아니라, 공개 전에 확인한 내용을 적어 둔 것입니다.

| 대상 | 라이선스 | 확인한 곳 |
|---|---|---|
| ACE-Step 1.5 코드 | MIT | `.ace-step/LICENSE` |
| ACE-Step XL-sft, 5Hz LM 4B 모델 | MIT | 모델 카드(`checkpoints/*/README.md`의 `license: mit`) |
| Gemma 4 31B | Apache 2.0 | [Google Open Source Blog](https://opensource.googleblog.com/2026/03/gemma-4-expanding-the-gemmaverse-with-apache-20.html) |
| Qwen3 토크나이저 (`vendor/qwen3-tokenizer.js`) | Apache 2.0 | [Qwen3-Embedding-0.6B](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B)의 `tokenizer.json`을 JavaScript에서 읽도록 형식만 바꾼 파일. 저작권은 Qwen 팀에 있음. [라이선스 전문](https://www.apache.org/licenses/LICENSE-2.0) |
| ffmpeg | LGPL/GPL | 실행 파일만 호출하고 배포하지 않음 |

## 사진과 그림
| 쓴 곳 | 출처 |
|---|---|
| 첫 화면과 배경의 카페 사진 | Unsplash: [hamtom](https://unsplash.com/photos/sRrgfw5HnxI), [Fatemeh Rz](https://unsplash.com/photos/JHEGJTvatps), [X F](https://unsplash.com/photos/pPhRZSm0g44), [Vladislav Bogutski](https://unsplash.com/photos/8KByBVAm1nM) |
| 앨범 표지, 장르 그림, 턴테이블 | AI로 만듦(Codex) |

[Unsplash 라이선스](https://unsplash.com/license)는 무료 사용과 수정을 허용하고 출처 표시를 의무로 두지 않습니다. 그래도 사이트 아래에 작가 이름을 적었습니다. 사진을 그대로 팔거나 비슷한 사진 서비스를 만드는 데 쓰는 것은 허용되지 않습니다.

## 만든 노래를 공개할 때
- ACE-Step 모델 카드는 만든 음악을 상업적으로도 쓸 수 있다고 적고 있습니다. 학습 데이터가 저작권 없는/허가받은 음악이라는 것은 프로젝트의 주장입니다.
- 같은 문서가 권하는 대로: 결과물이 기존 곡과 지나치게 비슷하지 않은지 듣고 확인하고, AI로 만든 음악임을 밝힙니다.
- 듣기 전용 사이트와 README에 "AI로 만든 노래(가사: Gemma 4, 노래: ACE-Step 1.5)"라고 적습니다.
- 모델 파일(가중치)은 저장소와 사이트에 올리지 않습니다. 실행 방법만 안내합니다.

## 출처
- [Gemma 4: Expanding the Gemmaverse with Apache 2.0](https://opensource.googleblog.com/2026/03/gemma-4-expanding-the-gemmaverse-with-apache-20.html)
- [ACE-Step 1.5 모델 카드](https://huggingface.co/ACE-Step/acestep-v15-base/blob/main/README.md)
- [ACE-Step 1.5 논문 (arXiv 2602.00744)](https://arxiv.org/html/2602.00744v1)
