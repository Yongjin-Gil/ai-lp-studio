<div align="center">

<h1>AI LP</h1>

<p><b>이야기를 적으면, 한 장의 앨범이 됩니다.</b><br>AI로 만든 앨범 6장, 34곡을 턴테이블에서 들어 보세요.</p>

<a href="https://yongjin-gil.github.io/ai-lp/"><img src="showcase/readme/turntable.gif" width="820" alt="턴테이블에서 노래에 맞춰 가사가 나오는 화면"></a>

<h3><a href="https://yongjin-gil.github.io/ai-lp/">▶ 지금 들어 보기</a> &nbsp;·&nbsp; <a href="{{REPO}}">만드는 프로그램</a></h3>

</div>

## 앨범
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

## 둘러보기
| 첫 화면 | 만드는 과정 |
|---|---|
| [![첫 화면](showcase/readme/home.jpg)](https://yongjin-gil.github.io/ai-lp/) | [![만드는 과정](showcase/readme/process.jpg)](https://yongjin-gil.github.io/ai-lp/#process) |

- 노래에 맞춰 가사가 한 줄씩 나오고, A면이 끝나면 판을 뒤집습니다.
- 6개 장르, 18가지 소리를 25초씩 들어 볼 수 있습니다.
- 여덟 마디 비트에서 앨범 여섯 장이 되기까지, 2분 31초 메이킹 필름이 있습니다.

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
