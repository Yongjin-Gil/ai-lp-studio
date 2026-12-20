'use strict';
// Music data from docs/song-flow/02-catalog.md (the source of truth; change the doc first).
// Open: indie → indie-band, ballad → piano-ballad; the other genres/subgenres are 'soon' and carry card values only.
const Catalog = (() => {
  const genres = [
    {id: 'ballad', name: '발라드', homeLine: '목소리와 여백', imageScene: '창가의 피아노', image: null, status: 'open'},
    {id: 'dance', name: '댄스', homeLine: '몸을 움직이는 박자', imageScene: '불 켜진 플로어', image: null, status: 'open'},
    {id: 'hiphop', name: '랩/힙합', homeLine: '말의 리듬과 킥', imageScene: '샘플러 패드', image: null, status: 'open'},
    {id: 'rnb', name: 'R&B', homeLine: '베이스 위로 흐르는 목소리', imageScene: '주황빛 전기 건반', image: null, status: 'open'},
    {id: 'indie', name: '인디', homeLine: '가까이서 듣는 밴드', imageScene: '연습실 문틈', image: null, status: 'open'},
    {id: 'rock', name: '록', homeLine: '리프와 드럼의 추진력', imageScene: '앰프 앞 무대', image: null, status: 'open'},
  ];

  const card = (id, genreId, name, imageScene, sound, bpm, timeSignature, key, progression, extra = {}) =>
    ({id, genreId, name, imageScene, sound, image: null, status: 'soon', bpm, timeSignature, halfTime: false, key, progression, ...extra});

  const subgenres = [
    card('piano-ballad', 'ballad', '피아노 발라드', '비친 창과 건반', '왼손 저음 사이로 한 음씩 노래가 드러남', 68, '4/4', 'Eb major', 'I–iii–vi–IV', {
      status: 'open',
      styleLabel: 'drama soundtrack piano ballad',
      palette: 'Grand piano, warm strings, acoustic bass, soft drums',
      textures: ['small hall reverb', 'a close-miked piano', 'soft tape warmth'],
      lead: 'piano',
      band: 'piano, strings, bass and drums',
      levels: {
        0: {players: ['piano'], styles: 'one piano playing sparse single notes, nothing else', cue: 'sparse single piano notes'},
        1: {players: ['piano', 'strings'], styles: 'broken piano chords, one long low cello', cue: 'broken piano chords, one long low cello'},
        2: {players: ['piano', 'bass', 'drums'], styles: 'steady piano chords, long bass notes, light brushed drums', cue: 'steady piano chords, long bass notes, light brushed drums'},
        3: {players: ['piano', 'strings', 'bass', 'drums'], styles: 'wide piano chords, soaring strings, moving bass, full drums', cue: 'wide piano chords, soaring strings, moving bass, full drums'},
        R: {players: ['bass', 'drums'], styles: 'bass and brushed drums only', cue: 'bass and brushed drums only'},
      },
      answer: {styles: 'a short piano phrase answers each sung line', cue: 'a short piano phrase answers each line'},
      stop: {styles: 'everything rests for one beat', cue: 'everything rests for one beat'},
      avoid: ['key changes', 'synths', 'electric guitar'],
      checkWords: ['key change', 'modulat', 'synth', 'electric guitar', 'distort'],
      instrumentTerms: {piano: ['piano'], strings: ['string', 'cello', 'violin'], bass: ['bass'], drums: ['drum', 'kit', 'snare', 'rim', 'kick', 'cymbal', 'brush']},
      collectionIds: [],
    }),
    card('folk-ballad', 'ballad', '포크 발라드', '햇빛 속 나무 기타', '손끝으로 뜯는 기타와 흔들리는 세 박', 84, '3/4', 'G major', 'I–V–vi–IV', {
      status: 'open',
      styleLabel: 'acoustic folk ballad',
      palette: 'Fingerpicked acoustic guitar, upright bass, brushed drums, light strings',
      textures: ['warm wooden room', 'close intimate miking', 'soft tape warmth'],
      lead: 'guitar',
      band: 'acoustic guitar, bass and soft drums',
      levels: {
        0: {players: ['guitar'], styles: 'one fingerpicked acoustic guitar, nothing else', cue: 'fingerpicked acoustic guitar'},
        1: {players: ['guitar', 'bass'], styles: 'fingerpicked guitar and long upright bass notes', cue: 'fingerpicked guitar, long bass notes'},
        2: {players: ['guitar', 'bass', 'drums'], styles: 'strummed acoustic guitar, upright bass, soft brushed drums', cue: 'strummed guitar, upright bass, brushed drums'},
        3: {players: ['guitar', 'bass', 'drums', 'strings'], styles: 'full acoustic guitar strumming, upright bass, brushed drums and warm strings', cue: 'full strumming, bass, brushed drums, strings'},
        R: {players: ['bass', 'drums'], styles: 'upright bass and brushed drums only', cue: 'bass and brushes only'},
      },
      answer: {styles: 'a short guitar phrase answers each sung line', cue: 'a short guitar phrase answers each line'},
      stop: {styles: 'the guitar stops for one beat', cue: 'the guitar stops for one beat'},
      avoid: ['synths', 'electric guitar', 'key changes'],
      checkWords: ['synth', 'electric guitar', 'key change', 'modulat'],
      instrumentTerms: {'guitar': ['guitar'], 'bass': ['bass'], 'drums': ['drum', 'brush'], 'strings': ['string', 'cello', 'violin']},
      collectionIds: [],
    }),
    card('soul-ballad', 'ballad', '소울 발라드', '빈 홀의 업라이트 피아노', '세분된 박 위에 긴 음이 걸림', 62, '6/8', 'Bb major', 'Imaj7–vi7–ii7–V7', {
      status: 'open',
      styleLabel: 'soul ballad',
      palette: 'Upright piano, warm organ, bass, slow 6/8 drums',
      textures: ['vintage soul warmth', 'small hall reverb', 'soft tape saturation'],
      lead: 'piano',
      band: 'piano, bass, drums and organ',
      levels: {
        0: {players: ['piano'], styles: 'one upright piano playing slow triplet chords, nothing else', cue: 'slow triplet piano chords'},
        1: {players: ['piano', 'bass'], styles: 'triplet piano chords and long bass notes', cue: 'triplet piano, long bass notes'},
        2: {players: ['piano', 'bass', 'drums'], styles: 'piano chords, round bass, slow 6/8 drums', cue: 'piano chords, bass, slow 6/8 drums'},
        3: {players: ['piano', 'bass', 'drums', 'organ'], styles: 'big piano chords, warm organ, bass and full slow 6/8 drums', cue: 'big piano, warm organ, bass, full drums'},
        R: {players: ['bass', 'drums'], styles: 'bass and slow drums only', cue: 'bass and slow drums only'},
      },
      answer: {styles: 'a short piano fill answers each sung line', cue: 'a short piano fill answers each line'},
      stop: {styles: 'the band holds for one beat', cue: 'the band holds for one beat'},
      avoid: ['synths', 'distortion', 'key changes'],
      checkWords: ['synth', 'distort', 'key change', 'modulat'],
      instrumentTerms: {'piano': ['piano'], 'bass': ['bass'], 'drums': ['drum', 'kit', 'snare'], 'organ': ['organ']},
      collectionIds: [],
    }),
    card('disco-pop', 'dance', '디스코 팝', '미러볼과 베이스 줄', '고른 킥 사이를 옥타브 베이스가 튀어 다님', 116, '4/4', 'A minor', 'i–iv–VII–III', {
      status: 'open',
      styleLabel: 'disco pop',
      palette: 'Octave-jumping bass, funky rhythm guitar, disco strings, four-on-the-floor drums',
      textures: ['glossy dance sheen', 'warm analog console', 'wide stereo strings'],
      lead: 'bass',
      band: 'bass, guitar, strings and drums',
      levels: {
        0: {players: ['bass'], styles: 'octave bass line alone, nothing else', cue: 'octave bass line alone'},
        1: {players: ['bass', 'guitar', 'drums'], styles: 'octave bass, muted funky guitar, four-on-the-floor kick', cue: 'octave bass, funky guitar, steady kick'},
        2: {players: ['bass', 'guitar', 'drums'], styles: 'bouncing bass, funky guitar, full four-on-the-floor drums with claps', cue: 'bouncing bass, funky guitar, full disco drums'},
        3: {players: ['bass', 'guitar', 'drums', 'strings'], styles: 'bouncing bass, funky guitar, sweeping disco strings, full drums', cue: 'bass, guitar, disco strings, full drums'},
        R: {players: ['bass', 'drums'], styles: 'bass and four-on-the-floor drums only', cue: 'bass and kick only'},
      },
      answer: {styles: 'a short string stab answers each sung line', cue: 'a short string stab answers each line'},
      stop: {styles: 'everything drops out for one beat', cue: 'everything drops out for one beat'},
      avoid: ['acoustic guitar', 'distortion', 'key changes'],
      checkWords: ['acoustic guitar', 'distort', 'key change', 'modulat'],
      instrumentTerms: {'bass': ['bass'], 'guitar': ['guitar'], 'drums': ['drum', 'kick', 'hi-hat', 'clap'], 'strings': ['string']},
      collectionIds: [],
    }),
    card('synth-pop', 'dance', '신스 팝', '네온 계단과 신시사이저', '짧게 되풀이되는 신스 음형과 고른 전자 드럼', 112, '4/4', 'C major', 'vi–IV–I–V', {
      status: 'open',
      styleLabel: 'synth-pop',
      palette: 'Warm analog synths, synth bass, punchy electronic drums',
      textures: ['glossy studio sheen', 'light tape saturation', 'wide stereo chorus'],
      lead: 'synth',
      band: 'synths, bass and drums',
      levels: {
        0: {players: ['synth'], styles: 'one soft synth pad and arpeggio, nothing else', cue: 'soft synth pad and arpeggio'},
        1: {players: ['synth', 'bass', 'drums'], styles: 'synth arpeggio, long bass notes, soft electronic hi-hats', cue: 'synth arpeggio, long bass notes, soft hi-hats'},
        2: {players: ['synth', 'bass', 'drums'], styles: 'bright synth chords, pulsing bass, steady electronic drums', cue: 'bright synth chords, pulsing bass, steady electronic drums'},
        3: {players: ['synth', 'bass', 'drums'], styles: 'wide layered synths, driving bass, full electronic drums with claps', cue: 'wide layered synths, driving bass, full drums with claps'},
        R: {players: ['bass', 'drums'], styles: 'bass and electronic drums only', cue: 'bass and electronic drums only'},
      },
      answer: {styles: 'a short synth riff answers each sung line', cue: 'a short synth riff answers each line'},
      stop: {styles: 'everything drops out for one beat', cue: 'everything drops out for one beat'},
      avoid: ['acoustic guitar', 'orchestra', 'key changes'],
      checkWords: ['acoustic guitar', 'orchestra', 'key change', 'modulat'],
      instrumentTerms: {'synth': ['synth', 'pad', 'arpeggi'], 'bass': ['bass'], 'drums': ['drum', 'hi-hat', 'clap', 'kick', 'snare']},
      collectionIds: [],
    }),
    card('uk-garage', 'dance', '투스텝 댄스', '젖은 길에 어긋난 발자국', '킥이 비운 자리를 잘게 쪼갠 하이햇이 채움', 130, '4/4', 'F minor', 'i7–iv7', {
      status: 'open',
      styleLabel: 'UK garage two-step',
      palette: 'Shuffled two-step drums, deep sub bass, chopped vocal chords, warm organ stabs',
      textures: ['late-night club sheen', 'crisp shuffled hi-hats', 'deep sub warmth'],
      lead: 'drums',
      band: 'drums, bass and chords',
      levels: {
        0: {players: ['keys'], styles: 'soft organ chords, nothing else', cue: 'soft organ chords'},
        1: {players: ['keys', 'bass', 'drums'], styles: 'organ chords, deep sub bass, shuffled hi-hats', cue: 'organ chords, sub bass, shuffled hi-hats'},
        2: {players: ['keys', 'bass', 'drums'], styles: 'organ stabs, deep sub bass, skippy two-step drums', cue: 'organ stabs, sub bass, two-step drums'},
        3: {players: ['keys', 'bass', 'drums'], styles: 'bright organ stabs, rolling sub bass, full skippy two-step drums', cue: 'bright stabs, rolling bass, full two-step drums'},
        R: {players: ['bass', 'drums'], styles: 'sub bass and two-step drums only', cue: 'sub bass and two-step drums only'},
      },
      answer: {styles: 'a short chopped organ stab answers each sung line', cue: 'a short organ stab answers each line'},
      stop: {styles: 'the beat drops out for one beat', cue: 'the beat drops out for one beat'},
      avoid: ['acoustic guitar', 'distortion', 'key changes'],
      checkWords: ['acoustic guitar', 'distort', 'key change', 'modulat'],
      instrumentTerms: {'keys': ['organ', 'chord', 'stab'], 'bass': ['bass'], 'drums': ['drum', 'hi-hat', 'two-step', 'kick', 'snare']},
      collectionIds: [],
    }),
    card('boom-bap', 'hiphop', '붐뱁', '먼지 낀 샘플러', '마른 스네어 뒤에 말끝이 느긋하게 놓임', 86, '4/4', 'D minor', 'i7–iv7', {
      status: 'open',
      styleLabel: 'Korean boom-bap hip-hop',
      palette: 'Dusty sampled piano loop, upright bass, hard dry boom-bap drums',
      textures: ['dusty vinyl crackle', 'warm sampler grit', 'dry mono drums'],
      lead: 'piano',
      band: 'beat, bass and piano',
      levels: {
        0: {players: ['piano'], styles: 'dusty sampled piano loop, nothing else', cue: 'dusty piano loop'},
        1: {players: ['piano', 'bass', 'drums'], styles: 'piano loop, deep bass, soft dry kick and snare', cue: 'piano loop, bass, dry kick and snare'},
        2: {players: ['piano', 'bass', 'drums'], styles: 'piano loop, bass, hard dry boom-bap drums', cue: 'piano loop, bass, hard boom-bap drums'},
        3: {players: ['piano', 'bass', 'drums', 'scratch'], styles: 'piano loop, bass, hard boom-bap drums and record scratches', cue: 'piano loop, bass, hard drums, scratches'},
        R: {players: ['bass', 'drums'], styles: 'bass and boom-bap drums only', cue: 'bass and drums only'},
      },
      answer: {styles: 'a short piano chop answers each line', cue: 'a short piano chop answers each line'},
      stop: {styles: 'the beat stops for one beat', cue: 'the beat stops for one beat'},
      avoid: ['singing in the verses', 'key changes'],
      checkWords: ['key change', 'modulat'],
      instrumentTerms: {'piano': ['piano', 'loop', 'sample'], 'bass': ['bass'], 'drums': ['drum', 'kick', 'snare'], 'scratch': ['scratch']},
      collectionIds: [],
    }),
    card('trap', 'hiphop', '트랩', '낮은 조명 아래 드럼 머신', '긴 808과 빠른 하이햇이 교차', 142, '4/4', 'C minor', 'i–VI', {
      halfTime: true,
      status: 'open',
      styleLabel: 'Korean trap hip-hop',
      palette: 'Long 808 bass, fast rolling hi-hats, dark synth pad, hard snare',
      textures: ['dark club sheen', 'heavy sub bass', 'crisp hi-hats'],
      lead: 'synth',
      band: 'beat, bass and synth',
      levels: {
        0: {players: ['synth'], styles: 'dark synth pad, nothing else', cue: 'dark synth pad'},
        1: {players: ['synth', 'bass', 'drums'], styles: 'dark pad, long 808 bass, soft hi-hats', cue: 'dark pad, long 808, soft hi-hats'},
        2: {players: ['synth', 'bass', 'drums'], styles: 'dark pad, long 808 bass, fast rolling hi-hats and hard snare', cue: '808 bass, rolling hi-hats, hard snare'},
        3: {players: ['synth', 'bass', 'drums'], styles: 'layered dark synths, heavy 808 bass, fast rolling hi-hats and hard snare', cue: 'layered synths, heavy 808, rolling hi-hats'},
        R: {players: ['bass', 'drums'], styles: '808 bass and hi-hats only', cue: '808 and hi-hats only'},
      },
      answer: {styles: 'a short synth stab answers each line', cue: 'a short synth stab answers each line'},
      stop: {styles: 'the beat stops for one beat', cue: 'the beat stops for one beat'},
      avoid: ['singing in the verses', 'key changes'],
      checkWords: ['key change', 'modulat'],
      instrumentTerms: {'synth': ['synth', 'pad'], 'bass': ['808', 'bass'], 'drums': ['drum', 'hi-hat', 'snare', 'kick']},
      collectionIds: [],
    }),
    card('guitar-rap', 'hiphop', '기타 랩', '불 꺼진 책상과 뮤트 기타', '짧게 끊는 기타에 낮은 랩과 좁은 음역의 훅', 78, '4/4', 'D minor', 'i–VI–iv–V', {
      status: 'open',
      styleLabel: 'Korean guitar rap',
      palette: 'Muted electric guitar loop, warm bass, laid-back hip-hop drums',
      textures: ['late-night bedroom warmth', 'soft tape hiss', 'dry close vocals'],
      lead: 'guitar',
      band: 'beat, bass and guitar',
      levels: {
        0: {players: ['guitar'], styles: 'muted electric guitar loop, nothing else', cue: 'muted guitar loop'},
        1: {players: ['guitar', 'bass', 'drums'], styles: 'muted guitar loop, warm bass, soft hip-hop drums', cue: 'guitar loop, bass, soft drums'},
        2: {players: ['guitar', 'bass', 'drums'], styles: 'guitar loop, warm bass, laid-back hip-hop drums', cue: 'guitar loop, bass, laid-back drums'},
        3: {players: ['guitar', 'bass', 'drums'], styles: 'layered guitars, warm bass, full hip-hop drums', cue: 'layered guitars, bass, full drums'},
        R: {players: ['bass', 'drums'], styles: 'bass and hip-hop drums only', cue: 'bass and drums only'},
      },
      answer: {styles: 'a short guitar lick answers each line', cue: 'a short guitar lick answers each line'},
      stop: {styles: 'the beat stops for one beat', cue: 'the beat stops for one beat'},
      avoid: ['singing in the verses', 'key changes'],
      checkWords: ['key change', 'modulat'],
      instrumentTerms: {'guitar': ['guitar'], 'bass': ['bass'], 'drums': ['drum', 'kick', 'snare']},
      collectionIds: [],
    }),
    card('neo-soul', 'rnb', '네오 소울', '전기 건반과 낡은 스툴', '두꺼운 화음과 느슨한 백비트', 82, '4/4', 'Eb major', 'ii9–V13–Imaj9', {
      status: 'open',
      styleLabel: 'neo-soul R&B',
      palette: 'Warm electric piano, round bass, laid-back live drums',
      textures: ['vintage tape warmth', 'small room ambience', 'soft vinyl warmth'],
      lead: 'keys',
      band: 'electric piano, bass and drums',
      levels: {
        0: {players: ['keys'], styles: 'one warm electric piano playing soft chords, nothing else', cue: 'soft electric piano chords'},
        1: {players: ['keys', 'bass', 'drums'], styles: 'electric piano chords, long round bass notes, soft rim clicks', cue: 'electric piano chords, long bass notes, rim clicks'},
        2: {players: ['keys', 'bass', 'drums'], styles: 'electric piano chords, groovy bass, laid-back drums', cue: 'electric piano chords, groovy bass, laid-back drums'},
        3: {players: ['keys', 'bass', 'drums'], styles: 'rich electric piano chords, busy groovy bass, full laid-back drums', cue: 'rich electric piano chords, busy bass, full drums'},
        R: {players: ['bass', 'drums'], styles: 'bass and laid-back drums only', cue: 'bass and laid-back drums only'},
      },
      answer: {styles: 'a short electric piano lick answers each sung line', cue: 'a short electric piano lick answers each line'},
      stop: {styles: 'the band stops for one beat', cue: 'the band stops for one beat'},
      avoid: ['synths', 'distortion', 'key changes'],
      checkWords: ['synth', 'distort', 'key change', 'modulat'],
      instrumentTerms: {'keys': ['electric piano', 'keys', 'rhodes'], 'bass': ['bass'], 'drums': ['drum', 'kit', 'snare', 'rim', 'kick', 'hi-hat']},
      collectionIds: [],
    }),
    card('alt-rnb', 'rnb', '얼터너티브 R&B', '새벽 블라인드 사이 빛', '드문 서브베이스와 숨 가까운 보컬', 72, '4/4', 'F minor', 'i9–VImaj7', {
      status: 'open',
      styleLabel: 'alternative R&B',
      palette: 'Deep sub bass, hazy synth pads, sparse crisp drums, airy vocals',
      textures: ['late-night haze', 'soft tape warmth', 'wide airy reverb'],
      lead: 'synth',
      band: 'sub bass, pads and sparse drums',
      levels: {
        0: {players: ['synth'], styles: 'hazy synth pad, nothing else', cue: 'hazy synth pad'},
        1: {players: ['synth', 'bass', 'drums'], styles: 'hazy pad, deep sub bass, sparse finger snaps', cue: 'hazy pad, sub bass, sparse snaps'},
        2: {players: ['synth', 'bass', 'drums'], styles: 'hazy pads, deep sub bass, slow crisp drums', cue: 'hazy pads, sub bass, slow crisp drums'},
        3: {players: ['synth', 'bass', 'drums'], styles: 'layered hazy pads, deep sub bass, full slow drums', cue: 'layered pads, deep bass, full slow drums'},
        R: {players: ['bass', 'drums'], styles: 'sub bass and sparse drums only', cue: 'sub bass and sparse drums only'},
      },
      answer: {styles: 'a short airy synth line answers each sung line', cue: 'a short airy synth line answers each line'},
      stop: {styles: 'everything hangs for one beat', cue: 'everything hangs for one beat'},
      avoid: ['acoustic guitar', 'distortion', 'key changes'],
      checkWords: ['acoustic guitar', 'distort', 'key change', 'modulat'],
      instrumentTerms: {'synth': ['synth', 'pad'], 'bass': ['bass'], 'drums': ['drum', 'snap', 'kick', 'snare', 'hi-hat']},
      collectionIds: [],
    }),
    card('swing-rnb', 'rnb', '스윙 R&B', '리듬 머신 위 흔들린 조명', '튕기는 셔플과 짧은 보컬 응답', 102, '4/4', 'Bb major', 'I7–IV7', {
      status: 'open',
      styleLabel: 'new jack swing R&B',
      palette: 'Swung drum machine, punchy bass, bright keys stabs, shuffled hi-hats',
      textures: ['retro 90s sheen', 'punchy drum machine', 'warm analog keys'],
      lead: 'keys',
      band: 'keys, bass and swung drums',
      levels: {
        0: {players: ['keys'], styles: 'bright keys chords, nothing else', cue: 'bright keys chords'},
        1: {players: ['keys', 'bass', 'drums'], styles: 'keys chords, punchy bass, light swung hi-hats', cue: 'keys, punchy bass, swung hi-hats'},
        2: {players: ['keys', 'bass', 'drums'], styles: 'keys stabs, punchy bass, swung drum machine', cue: 'keys stabs, punchy bass, swung drums'},
        3: {players: ['keys', 'bass', 'drums'], styles: 'bright keys stabs, busy bass, full swung drum machine with claps', cue: 'bright stabs, busy bass, full swung drums'},
        R: {players: ['bass', 'drums'], styles: 'bass and swung drums only', cue: 'bass and swung drums only'},
      },
      answer: {styles: 'a short keys stab answers each sung line', cue: 'a short keys stab answers each line'},
      stop: {styles: 'the beat stops for one beat', cue: 'the beat stops for one beat'},
      avoid: ['acoustic guitar', 'distortion', 'key changes'],
      checkWords: ['acoustic guitar', 'distort', 'key change', 'modulat'],
      instrumentTerms: {'keys': ['keys', 'stab', 'chord'], 'bass': ['bass'], 'drums': ['drum', 'hi-hat', 'clap', 'kick', 'snare']},
      collectionIds: [],
    }),
    card('indie-band', 'indie', '기타 밴드', '작은 합주실의 기타 앰프', '맑은 일렉 기타, 손가락으로 치는 베이스, 작은 드럼이 한 방에서 연주', 88, '4/4', 'G major', 'I–V–vi–IV', {
      status: 'open',
      styleLabel: 'melodic indie band rock',
      palette: 'Clean electric guitar, fingerstyle bass, small live drum kit',
      textures: ['light room ambience', 'a close-miked dry amp', 'soft tape warmth'],
      lead: 'guitar',
      band: 'guitar, bass and drums',
      levels: {
        0: {players: ['guitar'], styles: 'one clean guitar picking single notes, nothing else', cue: 'single picked guitar notes'},
        1: {players: ['guitar', 'bass', 'drums'], styles: 'picked guitar notes, long bass notes, rim clicks', cue: 'picked guitar, long bass notes, rim clicks'},
        2: {players: ['guitar', 'bass', 'drums'], styles: 'short strummed guitar chords, steady bass, light snare', cue: 'short strummed chords, steady bass, light snare'},
        3: {players: ['guitar', 'bass', 'drums'], styles: 'ringing open guitar chords, walking bass, full kit with crash', cue: 'ringing open guitar chords, walking bass, full kit'},
        R: {players: ['bass', 'drums'], styles: 'bass and drums only', cue: 'bass and drums only'},
      },
      answer: {styles: 'two muted guitar strums answer each sung line', cue: 'two muted guitar strums answer each line'},
      stop: {styles: 'the band stops for one beat', cue: 'band stops for one beat'},
      avoid: ['distortion', 'power chords', 'synths', 'strings', 'key changes'],
      checkWords: ['distort', 'power chord', 'synth', 'string section', 'orchestra', 'key change', 'modulat'],
      instrumentTerms: {guitar: ['guitar'], bass: ['bass'], drums: ['drum', 'kit', 'snare', 'rim', 'kick', 'hi-hat', 'crash']},
      collectionIds: [],
    }),
    card('dream-pop', 'indie', '드림 팝', '초점이 흐린 옥상 안테나', '잔향 긴 기타 위에 선율이 떠 있음', 94, '4/4', 'D major', 'Imaj7–IVmaj7', {
      status: 'open',
      styleLabel: 'dreamy indie dream-pop',
      palette: 'Reverb-soaked chorus guitars, soft bass, gentle drums',
      textures: ['washy shimmer reverb', 'soft tape haze', 'wide dreamy stereo'],
      lead: 'guitar',
      band: 'guitars, bass and drums',
      levels: {
        0: {players: ['guitar'], styles: 'one reverb-soaked guitar playing slow chords, nothing else', cue: 'slow reverb guitar chords'},
        1: {players: ['guitar', 'bass', 'drums'], styles: 'shimmering guitar chords, long soft bass notes, light brushed drums', cue: 'shimmering guitar chords, long bass notes, light brushed drums'},
        2: {players: ['guitar', 'bass', 'drums'], styles: 'chorus guitar strums, steady soft bass, gentle drums', cue: 'chorus guitar strums, steady bass, gentle drums'},
        3: {players: ['guitar', 'bass', 'drums'], styles: 'layered shimmering guitars, warm bass, full dreamy drums with cymbals', cue: 'layered shimmering guitars, warm bass, full drums'},
        R: {players: ['bass', 'drums'], styles: 'soft bass and gentle drums only', cue: 'soft bass and gentle drums only'},
      },
      answer: {styles: 'a short shimmering guitar line answers each sung line', cue: 'a short shimmering guitar line answers each line'},
      stop: {styles: 'everything hangs for one beat', cue: 'everything hangs for one beat'},
      avoid: ['distortion', 'rapping', 'key changes'],
      checkWords: ['distort', 'rapping', 'key change', 'modulat'],
      instrumentTerms: {'guitar': ['guitar'], 'bass': ['bass'], 'drums': ['drum', 'kit', 'snare', 'kick', 'cymbal', 'brush']},
      collectionIds: [],
    }),
    card('indie-folk', 'indie', '인디 포크', '마룻바닥과 작은 마이크', '반복되는 핑거피킹 사이로 생활어가 들림', 96, '6/8', 'C major', 'I–IV–vi–V', {
      status: 'open',
      styleLabel: 'indie folk',
      palette: 'Fingerpicked acoustic guitar, soft bass, light percussion, warm harmonium',
      textures: ['wooden floor room tone', 'close homemade miking', 'soft tape hiss'],
      lead: 'guitar',
      band: 'guitar, bass and soft percussion',
      levels: {
        0: {players: ['guitar'], styles: 'one fingerpicked acoustic guitar repeating a pattern, nothing else', cue: 'fingerpicked guitar pattern'},
        1: {players: ['guitar', 'bass'], styles: 'fingerpicked guitar and soft bass', cue: 'fingerpicked guitar, soft bass'},
        2: {players: ['guitar', 'bass', 'drums'], styles: 'fingerpicked guitar, soft bass, light hand percussion', cue: 'guitar, bass, light percussion'},
        3: {players: ['guitar', 'bass', 'drums', 'harmonium'], styles: 'strummed guitar, bass, full soft drums and warm harmonium', cue: 'strummed guitar, bass, drums, harmonium'},
        R: {players: ['bass', 'drums'], styles: 'bass and soft percussion only', cue: 'bass and percussion only'},
      },
      answer: {styles: 'a short guitar phrase answers each sung line', cue: 'a short guitar phrase answers each line'},
      stop: {styles: 'the guitar stops for one beat', cue: 'the guitar stops for one beat'},
      avoid: ['synths', 'distortion', 'key changes'],
      checkWords: ['synth', 'distort', 'key change', 'modulat'],
      instrumentTerms: {'guitar': ['guitar'], 'bass': ['bass'], 'drums': ['drum', 'percussion', 'shaker'], 'harmonium': ['harmonium']},
      collectionIds: [],
    }),
    card('alt-rock', 'rock', '얼터너티브 록', '페달보드의 두 스위치', '살짝 일그러진 기타 리프와 힘 있는 드럼', 118, '4/4', 'E minor', 'i–III–VII–IV', {
      status: 'open',
      styleLabel: 'alternative rock band',
      palette: 'Overdriven electric guitars, electric bass, powerful live drums',
      textures: ['live room energy', 'a tight studio mix', 'warm amp tone'],
      lead: 'guitar',
      band: 'guitars, bass and drums',
      levels: {
        0: {players: ['guitar'], styles: 'one clean electric guitar playing a riff, nothing else', cue: 'clean guitar riff'},
        1: {players: ['guitar', 'bass', 'drums'], styles: 'muted guitar riff, steady bass, tight hi-hats', cue: 'muted guitar riff, steady bass, tight hi-hats'},
        2: {players: ['guitar', 'bass', 'drums'], styles: 'crunchy guitar riff, driving bass, solid rock drums', cue: 'crunchy guitar riff, driving bass, solid rock drums'},
        3: {players: ['guitar', 'bass', 'drums'], styles: 'big distorted guitars, driving bass, crashing full drums', cue: 'big distorted guitars, driving bass, crashing drums'},
        R: {players: ['bass', 'drums'], styles: 'bass and drums only', cue: 'bass and drums only'},
      },
      answer: {styles: 'a short guitar riff answers each sung line', cue: 'a short guitar riff answers each line'},
      stop: {styles: 'the band stops for one beat', cue: 'the band stops for one beat'},
      avoid: ['synths', 'strings', 'key changes'],
      checkWords: ['synth', 'string section', 'orchestra', 'key change', 'modulat'],
      instrumentTerms: {'guitar': ['guitar', 'riff'], 'bass': ['bass'], 'drums': ['drum', 'kit', 'snare', 'kick', 'hi-hat', 'crash', 'cymbal']},
      collectionIds: [],
    }),
    card('pop-punk', 'rock', '팝 펑크', '낮 공연의 드럼 라이저', '빠른 다운스트로크와 따라 부를 짧은 훅', 168, '4/4', 'D major', 'I–V–vi–IV', {
      status: 'open',
      styleLabel: 'pop punk band',
      palette: 'Fast palm-muted power chords, driving bass, fast punk drums',
      textures: ['bright garage energy', 'tight punchy mix', 'loud amp tone'],
      lead: 'guitar',
      band: 'guitars, bass and drums',
      levels: {
        0: {players: ['guitar'], styles: 'one clean electric guitar strumming fast, nothing else', cue: 'fast clean guitar'},
        1: {players: ['guitar', 'bass', 'drums'], styles: 'palm-muted guitar, driving bass, tight fast hi-hats', cue: 'palm-muted guitar, bass, fast hi-hats'},
        2: {players: ['guitar', 'bass', 'drums'], styles: 'fast power chords, driving bass, fast punk drums', cue: 'power chords, driving bass, fast punk drums'},
        3: {players: ['guitar', 'bass', 'drums'], styles: 'loud fast power chords, driving bass, crashing fast punk drums', cue: 'loud power chords, bass, crashing drums'},
        R: {players: ['bass', 'drums'], styles: 'bass and fast drums only', cue: 'bass and drums only'},
      },
      answer: {styles: 'a short guitar riff answers each sung line', cue: 'a short guitar riff answers each line'},
      stop: {styles: 'the band stops for one beat', cue: 'the band stops for one beat'},
      avoid: ['synths', 'strings', 'key changes'],
      checkWords: ['synth', 'string section', 'key change', 'modulat'],
      instrumentTerms: {'guitar': ['guitar', 'power chord'], 'bass': ['bass'], 'drums': ['drum', 'hi-hat', 'crash', 'snare', 'kick']},
      collectionIds: [],
    }),
    card('post-rock', 'rock', '포스트 록', '무대 바닥에 겹친 딜레이 페달', '딜레이로 겹쳐 울리는 기타 반복 음형, 노래는 적게', 80, '4/4', 'C major', 'vi–IV–I–V', {
      status: 'open',
      styleLabel: 'post-rock',
      palette: 'Delay-soaked guitar patterns, swelling bass, slow-building drums',
      textures: ['huge hall reverb', 'wide cinematic space', 'warm amp tone'],
      lead: 'guitar',
      band: 'guitars, bass and drums',
      levels: {
        0: {players: ['guitar'], styles: 'one delay guitar repeating a pattern, nothing else', cue: 'delay guitar pattern'},
        1: {players: ['guitar', 'bass'], styles: 'layered delay guitars and long bass notes', cue: 'delay guitars, long bass notes'},
        2: {players: ['guitar', 'bass', 'drums'], styles: 'layered delay guitars, swelling bass, building drums', cue: 'delay guitars, bass, building drums'},
        3: {players: ['guitar', 'bass', 'drums'], styles: 'huge wall of guitars, heavy bass, crashing cymbals', cue: 'wall of guitars, heavy bass, crashing cymbals'},
        R: {players: ['bass', 'drums'], styles: 'bass and slow drums only', cue: 'bass and slow drums only'},
      },
      answer: {styles: 'a delay guitar pattern answers each sung line', cue: 'a delay guitar pattern answers each line'},
      stop: {styles: 'everything stops for one beat', cue: 'everything stops for one beat'},
      avoid: ['synths', 'rapping', 'key changes'],
      checkWords: ['synth', 'rapping', 'key change', 'modulat'],
      instrumentTerms: {'guitar': ['guitar'], 'bass': ['bass'], 'drums': ['drum', 'cymbal', 'crash', 'snare']},
      collectionIds: [],
    }),
  ];

  const S = (id, tag, bars, level, vocal, slots, extras = []) => {
    const s = {id, tag, bars, level, vocal, extras};
    if (slots !== undefined) s.slots = slots;
    return s;
  };

  const concepts = [
    {
      id: 'intimate', name: '바로 곁에서',
      oneLine: '기타 한 대와 목소리로 시작해서, 끝까지 한 사람에게 들려주듯 작게 불러요.',
      strip: {
        start: {text: '기타가 한 음씩 뜯고, 다른 악기는 없어요. 목소리가 귀 바로 옆에 있어요.', sections: ['verse1', 'verse2']},
        chorus: {text: '베이스가 한 음을 길게 깔고, 드럼은 북 테두리만 ‘딱’ 쳐요. 노래 줄 사이마다 기타만 남는 빈틈이 있어요.', sections: ['hook']},
        end: {text: '첫 후렴과 같은 크기로 짧게 끝나요. 마지막 낱말만 바뀌고, 그 뒤에 기타 한 음이 남아요.', sections: ['finalHook', 'outro']},
      },
      scenes: [
        '합주실 구석, 꺼진 앰프 위에 걸터앉은 사람이 일렉 기타를 무릎에 올리고 줄 하나를 뜯는다. 드럼에는 천이 덮여 있다.',
        '베이시스트가 옆 의자에 앉아 왼손으로 줄 하나만 길게 누르고 있다. 드러머는 스틱 한 짝으로 북 테두리를 댄다.',
        '①과 같은 구도. 기타 줄 하나가 아직 흔들린다.',
      ],
      defaultDelivery: 'soft-breath',
      sections: [
        S('intro', 'Intro', 2, '0', 'none'),
        S('verse1', 'Verse 1', 8, '0', 'sung', 'v1[8]'),
        S('hook', 'Hook', 4, '1', 'sung', ['A', 'y'], ['space-between-lines']),
        S('verse2', 'Verse 2', 8, '0', 'sung', 'v2[8]'),
        S('finalHook', 'Final Hook', 4, '1', 'sung', ['A', 'y2'], ['space-between-lines']),
        S('outro', 'Outro', 2, null, 'none'),
      ],
      slotSyllables: {v1: [6, 9], v2: [6, 9], A: [4, 6], y: [5, 8], y2: [5, 8]},
      finalVariation: 'y2 != y, last word only',
      vocalCues: {finalHook: 'same small voice'},
      stylesArc: ['Verses: {L0}.', 'Hooks: {L1}; only {lead} between sung lines.'],
      stylesSafety: 'It never builds; the last hook stays as small as the first.',
      human: ['Hooks: same pitch as the verses, hold “{A}”, rest after each line.', 'Final hook: same size; only the last word changes.'],
      bans: 'No belting, high notes, ad-libs or harmonies.',
      ending: 'Stop before the last {lead} note.',
      outro: {styles: 'Ending: one {lead} note left ringing, then silence.', cue: 'one {lead} note rings out'},
      banWords: ['belt', 'louder', 'build', 'crescendo', 'ad-lib', 'adlib', 'harmon', 'shout'],
    },
    {
      id: 'pulse', name: '리듬을 타고',
      oneLine: '베이스와 드럼이 먼저 박자를 만들고, 노래와 기타가 한 줄씩 주고받아요.',
      strip: {
        start: {text: '베이스와 드럼이 두 마디 먼저 박자를 만들고, 기타가 짧게 끊어 친 코드로 들어와요. 노래도 짧게 끊어 말해요.', sections: ['intro', 'hookOpen', 'verse1']},
        chorus: {text: '노래가 한 줄 부르면, 다음 한 마디는 기타가 ‘착, 착’ 두 번 대답해요.', sections: ['chorus']},
        end: {text: '베이스와 드럼만 네 마디 남았다가 모두 한 박 멈추고, 후렴이 한 번 더 와요. 마지막 줄 가사만 바뀌고, 기타 대답 한 번으로 딱 끝나요.', sections: ['break', 'finalChorus', 'outro']},
      },
      scenes: [
        '드러머와 베이시스트가 마주 보고 고개를 같은 박자로 까딱인다. 기타리스트는 아직 줄을 손바닥으로 덮고 있다.',
        '보컬이 마이크에 대고 짧게 한 줄 던지자 기타리스트가 팔을 두 번 짧게 내려친다.',
        '네 사람 모두 팔을 든 채 멈춘 한 순간.',
      ],
      defaultDelivery: 'on-beat',
      sections: [
        S('intro', 'Intro', 2, 'R', 'none'),
        S('hookOpen', 'Hook', 4, '2', 'sung', ['A', 'b']),
        S('verse1', 'Verse', 8, '2', 'sung', 'v1[8]'),
        S('chorus', 'Chorus', 8, '2', 'sung', ['A', 'b', 'A', 'b'], ['answer']),
        S('break', 'Break', 4, 'R', 'none', undefined, ['stop']),
        S('finalChorus', 'Final Chorus', 8, '2', 'sung', ['A', 'b', 'A', 'b2'], ['answer']),
        S('outro', 'Outro', 2, null, 'none'),
      ],
      slotSyllables: {A: [4, 6], b: [4, 6], v1: [6, 8], b2: [4, 6]},
      finalVariation: 'b2 != b',
      vocalCues: {},
      stylesArc: ['Intro and break: {R}.', 'Elsewhere: {L2}.', 'Choruses: {answer}.', 'The break ends as {stop}.'],
      stylesSafety: 'No build-up.',
      human: ['Choruses: “{A}” short and ahead of the beat, then a bar for the {lead}.', 'Final chorus: only the last line changes.'],
      bans: 'No belting, ad-libs, harmonies or held notes.',
      ending: 'Stop dead with the band.',
      outro: {styles: 'Ending: one last {lead} answer, then a dead stop.', cue: 'one last {lead} answer, dead stop'},
      banWords: ['belt', 'ad-lib', 'adlib', 'harmon', 'sustain', 'long note'],
    },
    {
      id: 'band-lift', name: '마지막에 활짝',
      oneLine: '처음엔 말하듯 조용히 부르다가, 마지막 후렴에서 목소리는 그대로 두고 밴드만 크게 열려요.',
      strip: {
        start: {text: '기타는 한 음씩, 베이스는 긴 음, 드럼은 북 테두리 ‘딱’만 쳐요.', sections: ['verse1', 'verse2']},
        chorus: {text: '기타가 짧게 코드를 긁고, 스네어가 가볍게 들어와요.', sections: ['chorus']},
        end: {text: '기타 여섯 줄이 길게 울리고, 베이스가 음과 음 사이를 걸어 다니고, 심벌까지 쳐요. 목소리 높이와 크기는 첫 후렴과 같아요.', sections: ['finalChorus', 'outro']},
      },
      scenes: [
        '합주실 문틈으로 기타리스트가 줄 하나를 뜯는 손만 보인다. 드러머는 스틱으로 북 테두리를 친다.',
        '문이 반쯤 열려 세 사람이 다 보이고, 기타리스트가 손목을 짧게 흔들어 코드를 긁는다.',
        '문이 활짝 열리고 기타리스트가 여섯 줄을 크게 내려치며, 심벌이 흔들린다. 보컬은 ①과 같은 자세로 마이크 앞에 가만히 서 있다.',
      ],
      defaultDelivery: 'plain-talk',
      sections: [
        S('intro', 'Intro', 4, '0', 'none'),
        S('verse1', 'Verse 1', 8, '1', 'sung', 'v1[8]'),
        S('chorus', 'Chorus', 8, '2', 'sung', ['A', 'x', 'A', 'y']),
        S('verse2', 'Verse 2', 8, '1', 'sung', 'v2[8]'),
        S('bridge', 'Bridge', 4, '0', 'sung', 'br[2]', ['last-beat-empty']),
        S('finalChorus', 'Final Chorus', 8, '3', 'sung', ['A', 'x', 'A', 'y2']),
        S('outro', 'Outro', 2, null, 'none'),
      ],
      slotSyllables: {v1: [7, 10], v2: [7, 10], br: [6, 10], A: [5, 7], x: [7, 10], y: [7, 10], y2: [7, 10]},
      finalVariation: 'y2 != y',
      vocalCues: {finalChorus: 'voice stays low and level'},
      // Section by section, in song order: verses L1, first chorus L2, bridge L0 under the vocal with its last beat at rest,
      // final chorus L3. Every one is a required sentence (02 §보존 우선순위); the vocal rule is one Human line for every chorus.
      stylesArc: ['Verses: {L1}.', 'First chorus: {L2}.', 'Bridge: vocal over {L0}; last beat rests.', 'Final chorus: {L3}.'],
      stylesSafety: 'Only the band grows.',
      human: ['Every chorus: same melody, low register and level; hold the vowels of “{A}”.'],
      bans: 'No belting, ad-libs or harmonies.',
      ending: 'Release the last word early.',
      outro: {styles: 'Ending: one band hit, ring-out, silence.', cue: 'one band hit, ring out, silence'},
      banWords: ['belt', 'high note', 'higher', 'louder', 'ad-lib', 'adlib', 'harmon', 'double', 'falsetto', 'shout'],
    },
  ];

  // {subgenreId}--{conceptId}: any concept field, plus levels and avoid. copy = screen text (oneLine, strip).
  // 피아노 발라드는 구간마다 악기를 바꾸라는 지시를 빼고 한 문장으로 흐름만 준다(2026-12-18: 구간이 끊긴다는 청취 의견).
  // 구간 태그의 자세한 큐는 화면 검수용이고 엔진에는 구간 이름만 간다.
  const overrides = {
    'folk-ballad--intimate': {
      copy: {oneLine: '나무 기타 하나와 목소리로, 흔들리는 세 박 위에서 작게 불러요.', start: '손끝으로 뜯는 기타만 있어요.', chorus: '낮은 베이스가 살짝 들어와요.', end: '처음처럼 작게, 기타 화음 하나로 끝나요.'},
      stylesArc: ['One fingerpicked acoustic guitar and voice, rocking gently in three; it stays small and close.'], stylesSafety: '', human: ['Soft and close; hold “{A}” gently.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends on one guitar chord.', cue: 'one guitar chord rings out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'folk-ballad--pulse': {
      copy: {oneLine: '처음부터 끝까지 왈츠처럼 흔들리며 노래와 기타가 주고받아요.', start: '기타와 베이스, 브러시가 세 박을 만들어요.', chorus: '노래 한 줄마다 기타가 짧게 대답해요.', end: '기타가 한 박 쉬었다가 후렴이 다시 와요.'},
      stylesArc: ['Gentle waltz of strummed guitar, upright bass and brushes from start to end, with guitar answering the voice.'], stylesSafety: '', human: ['Warm and swaying; “{A}” is the hook.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends on a last strum.', cue: 'last strum rings out'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'folk-ballad--band-lift': {
      copy: {oneLine: '기타 하나로 시작해서, 마지막 후렴에서 현악까지 따뜻하게 차올라요.', start: '손끝으로 뜯는 기타로 시작해요.', chorus: '베이스와 브러시 드럼이 들어와요.', end: '기타를 크게 치고 현악이 감싸요.'},
      stylesArc: ['Starts with a fingerpicked guitar, bass and brushes join at the chorus, and the final chorus opens up with warm strings.'], stylesSafety: '', human: ['Quiet in the verses, warmer in the choruses with long notes on “{A}”; the final chorus is the peak.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends on guitar and strings fading.', cue: 'guitar and strings fade'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'soul-ballad--intimate': {
      copy: {oneLine: '낡은 피아노와 목소리로, 느리게 흔들리며 다정하게 불러요.', start: '피아노가 느린 세 잇단 화음을 짚어요.', chorus: '낮은 베이스가 살짝 들어와요.', end: '처음처럼 작게, 피아노 화음 하나가 남아요.'},
      stylesArc: ['Upright piano and voice in a slow 6/8 sway, with soft bass in the hooks; tender all the way.'], stylesSafety: '', human: ['Tender and soulful; hold “{A}” softly.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends on a soft piano chord.', cue: 'soft piano chord rings out'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'soul-ballad--pulse': {
      copy: {oneLine: '느린 소울 박자 위에서 노래와 피아노가 주고받아요.', start: '피아노와 베이스, 드럼이 느리게 흔들려요.', chorus: '노래 한 줄마다 피아노가 짧게 대답해요.', end: '밴드가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Slow soulful 6/8 groove of piano, bass and drums from start to end, with piano fills answering the voice.'], stylesSafety: '', human: ['Soulful and warm; “{A}” is the hook with long notes.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends on a last piano fill.', cue: 'last piano fill'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'soul-ballad--band-lift': {
      copy: {oneLine: '피아노 하나로 시작해서, 마지막 후렴에서 오르간과 목소리가 벅차올라요.', start: '피아노 혼자 시작해요.', chorus: '베이스와 드럼이 들어와요.', end: '오르간이 감싸고 목소리가 크게 열려요.'},
      stylesArc: ['Starts with piano alone, the band joins at the chorus, and the final chorus swells with organ and full voice.'], stylesSafety: '', human: ['Tender in the verses, soulful in the choruses with long notes on “{A}”; the final chorus is the emotional peak.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends with piano and organ ringing out.', cue: 'piano and organ ring out'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'disco-pop--intimate': {
      copy: {oneLine: '통통 튀는 베이스 위에서 가볍게, 끝까지 작게 불러요.', start: '옥타브 베이스와 작은 하이햇만 있어요.', chorus: '펑키한 기타가 살짝 들어와요.', end: '처음처럼 작게, 베이스가 사라지며 끝나요.'},
      stylesArc: ['Soft octave bass and light hi-hats under the voice, with gentle guitar in the hooks; it stays small.'], stylesSafety: '', human: ['Light and smooth; hold “{A}” softly.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends on the bass fading out.', cue: 'bass fades out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'disco-pop--pulse': {
      copy: {oneLine: '처음부터 끝까지 미러볼 아래서 춤추는 디스코예요.', start: '베이스와 킥이 고르게 박자를 만들어요.', chorus: '노래 한 줄마다 현악이 짧게 대답해요.', end: '모든 소리가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Danceable disco groove of bouncing bass, funky guitar and four-on-the-floor drums from start to end.'], stylesSafety: '', human: ['Bright and rhythmic, on the beat; “{A}” is the catchy hook.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends on one last string stab.', cue: 'one last string stab'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'disco-pop--band-lift': {
      copy: {oneLine: '베이스로 시작해서, 마지막 후렴에서 디스코 현악이 화려하게 터져요.', start: '베이스와 하이햇으로 시작해요.', chorus: '기타와 드럼이 들어와 춤추게 돼요.', end: '현악이 휘몰아치고 박수가 더해져요.'},
      stylesArc: ['Starts with bass and hi-hats, the full disco groove arrives at the chorus, and the final chorus bursts with sweeping strings.'], stylesSafety: '', human: ['Light in the verses, bright in the choruses; “{A}” is the catchy hook and the final chorus is the peak.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends with strings sweeping out.', cue: 'strings sweep out'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'uk-garage--intimate': {
      copy: {oneLine: '부드러운 오르간 화음 위에서, 끝까지 작게 불러요.', start: '오르간 화음만 있어요.', chorus: '잘게 쪼갠 하이햇과 낮은 베이스가 살짝 들어와요.', end: '처음처럼 작게, 화음 하나로 끝나요.'},
      stylesArc: ['Soft organ chords and voice, with shuffled hi-hats and sub bass in the hooks; it stays small.'], stylesSafety: '', human: ['Smooth and airy; hold “{A}” softly.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends on a soft organ chord.', cue: 'soft organ chord'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'uk-garage--pulse': {
      copy: {oneLine: '처음부터 끝까지 어긋나게 튀는 투스텝 리듬 위에서 노래해요.', start: '쪼갠 드럼과 낮은 베이스가 박자를 만들어요.', chorus: '노래 한 줄마다 짧은 오르간 소리가 대답해요.', end: '비트가 한 박 빠졌다가 후렴이 다시 와요.'},
      stylesArc: ['Skippy two-step groove of shuffled drums and deep sub bass from start to end, with organ stabs answering the voice.'], stylesSafety: '', human: ['Smooth and rhythmic, riding the shuffle; “{A}” is the hook.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends on one last organ stab.', cue: 'one last organ stab'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'uk-garage--band-lift': {
      copy: {oneLine: '잔잔한 화음으로 시작해서, 마지막 후렴에서 투스텝 비트가 꽉 차요.', start: '오르간 화음으로 시작해요.', chorus: '투스텝 비트가 떨어져 들어와요.', end: '드럼과 베이스가 굴러가듯 가득 차요.'},
      stylesArc: ['Starts with soft organ chords, the two-step beat drops in at the chorus, and the final chorus rolls with full drums and bass.'], stylesSafety: '', human: ['Smooth in the verses, brighter in the choruses on “{A}”; the final chorus is the peak.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends with the beat dropping out.', cue: 'beat drops out'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'boom-bap--intimate': {
      slotSyllables: {v1: [10, 15], v2: [10, 15], A: [4, 6], y: [5, 8], y2: [5, 8]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '먼지 낀 피아노 루프 위에서 조용히 랩을 하고, 후렴은 작게 노래해요.', start: '먼지 낀 피아노 루프만 있어요.', chorus: '베이스와 작은 드럼이 들어와요.', end: '처음처럼 작게, 루프가 사라지며 끝나요.'},
      stylesArc: ['Sparse dusty boom-bap beat with rapped verses close to the mic and a softly sung hook; it stays small.'], stylesSafety: '', human: ['Verses are rapped in a calm conversational flow; the hook “{A}” is sung softly.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends on the loop fading.', cue: 'loop fades out'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'boom-bap--pulse': {
      slotSyllables: {A: [4, 6], b: [4, 6], v1: [10, 15], b2: [4, 6]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '처음부터 끝까지 고개가 끄덕여지는 비트 위에서 벌스는 랩, 후렴은 노래예요.', start: '먼지 낀 피아노 루프와 마른 스네어이 박자를 만들어요.', chorus: '벌스는 박자에 맞춰 랩으로 말해요.', end: '비트가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Head-nodding dusty boom-bap groove from start to end; verses are rapped on the beat and the hook “{A}” is sung.'], stylesSafety: '', human: ['Verses are rapped rhythmically on the beat; the hook “{A}” is sung and catchy.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends on one last beat hit.', cue: 'one last beat hit'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'boom-bap--band-lift': {
      slotSyllables: {v1: [10, 15], v2: [10, 15], br: [8, 12], A: [5, 7], x: [7, 10], y: [7, 10], y2: [7, 10]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '조용한 랩으로 시작해서, 마지막 후렴에서 비트가 크게 터져요.', start: '먼지 낀 피아노 루프 위에서 랩으로 시작해요.', chorus: '후렴에서 비트가 꽉 차고 노래가 나와요.', end: '가장 큰 비트 위에서 후렴을 불러요.'},
      stylesArc: ['Starts sparse with rapped verses, the full dusty boom-bap beat hits at the chorus, and the final chorus is the biggest with a sung hook.'], stylesSafety: '', human: ['Verses are rapped, building intensity; the hook “{A}” is sung, and the final chorus is the peak.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends with the beat cutting out.', cue: 'beat cuts out'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'trap--intimate': {
      slotSyllables: {v1: [10, 15], v2: [10, 15], A: [4, 6], y: [5, 8], y2: [5, 8]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '긴 808 베이스 위에서 조용히 랩을 하고, 후렴은 작게 노래해요.', start: '긴 808 베이스만 있어요.', chorus: '베이스와 작은 드럼이 들어와요.', end: '처음처럼 작게, 루프가 사라지며 끝나요.'},
      stylesArc: ['Sparse dark trap beat with rapped verses close to the mic and a softly sung hook; it stays small.'], stylesSafety: '', human: ['Verses are rapped in a calm conversational flow; the hook “{A}” is sung softly.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends on the loop fading.', cue: 'loop fades out'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'trap--pulse': {
      slotSyllables: {A: [4, 6], b: [4, 6], v1: [10, 15], b2: [4, 6]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '처음부터 끝까지 고개가 끄덕여지는 비트 위에서 벌스는 랩, 후렴은 노래예요.', start: '긴 808 베이스와 빠른 하이햇이 박자를 만들어요.', chorus: '벌스는 박자에 맞춰 랩으로 말해요.', end: '비트가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Head-nodding dark trap groove from start to end; verses are rapped on the beat and the hook “{A}” is sung.'], stylesSafety: '', human: ['Verses are rapped rhythmically on the beat; the hook “{A}” is sung and catchy.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends on one last beat hit.', cue: 'one last beat hit'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'trap--band-lift': {
      slotSyllables: {v1: [10, 15], v2: [10, 15], br: [8, 12], A: [5, 7], x: [7, 10], y: [7, 10], y2: [7, 10]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '조용한 랩으로 시작해서, 마지막 후렴에서 비트가 크게 터져요.', start: '긴 808 베이스 위에서 랩으로 시작해요.', chorus: '후렴에서 비트가 꽉 차고 노래가 나와요.', end: '가장 큰 비트 위에서 후렴을 불러요.'},
      stylesArc: ['Starts sparse with rapped verses, the full dark trap beat hits at the chorus, and the final chorus is the biggest with a sung hook.'], stylesSafety: '', human: ['Verses are rapped, building intensity; the hook “{A}” is sung, and the final chorus is the peak.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends with the beat cutting out.', cue: 'beat cuts out'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'guitar-rap--intimate': {
      slotSyllables: {v1: [10, 15], v2: [10, 15], A: [4, 6], y: [5, 8], y2: [5, 8]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '짧게 끊는 기타 위에서 조용히 랩을 하고, 후렴은 작게 노래해요.', start: '짧게 끊는 기타만 있어요.', chorus: '베이스와 작은 드럼이 들어와요.', end: '처음처럼 작게, 루프가 사라지며 끝나요.'},
      stylesArc: ['Sparse guitar rap beat with rapped verses close to the mic and a softly sung hook; it stays small.'], stylesSafety: '', human: ['Verses are rapped in a calm conversational flow; the hook “{A}” is sung softly.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends on the loop fading.', cue: 'loop fades out'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'guitar-rap--pulse': {
      slotSyllables: {A: [4, 6], b: [4, 6], v1: [10, 15], b2: [4, 6]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '처음부터 끝까지 고개가 끄덕여지는 비트 위에서 벌스는 랩, 후렴은 노래예요.', start: '짧게 끊는 기타와 낮은 랩이 박자를 만들어요.', chorus: '벌스는 박자에 맞춰 랩으로 말해요.', end: '비트가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Head-nodding guitar rap groove from start to end; verses are rapped on the beat and the hook “{A}” is sung.'], stylesSafety: '', human: ['Verses are rapped rhythmically on the beat; the hook “{A}” is sung and catchy.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends on one last beat hit.', cue: 'one last beat hit'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'guitar-rap--band-lift': {
      slotSyllables: {v1: [10, 15], v2: [10, 15], br: [8, 12], A: [5, 7], x: [7, 10], y: [7, 10], y2: [7, 10]}, vocalCues: {verse1: 'rapped verse', verse2: 'rapped verse'},
      copy: {oneLine: '조용한 랩으로 시작해서, 마지막 후렴에서 비트가 크게 터져요.', start: '짧게 끊는 기타 위에서 랩으로 시작해요.', chorus: '후렴에서 비트가 꽉 차고 노래가 나와요.', end: '가장 큰 비트 위에서 후렴을 불러요.'},
      stylesArc: ['Starts sparse with rapped verses, the full guitar rap beat hits at the chorus, and the final chorus is the biggest with a sung hook.'], stylesSafety: '', human: ['Verses are rapped, building intensity; the hook “{A}” is sung, and the final chorus is the peak.'], bans: 'No screaming.', ending: '',
      outro: {styles: 'It ends with the beat cutting out.', cue: 'beat cuts out'}, defaultDelivery: 'on-beat',
      banWords: ['scream', 'growl'],
    },
    'alt-rnb--intimate': {
      copy: {oneLine: '새벽 같은 신스 위에서, 숨 섞인 목소리로 작게 불러요.', start: '흐릿한 신스만 있어요.', chorus: '낮은 서브베이스가 살짝 들어와요.', end: '처음처럼 작게, 신스가 사라지며 끝나요.'},
      stylesArc: ['Hazy pad and breathy close voice, with sub bass in the hooks; dark and intimate all the way.'], stylesSafety: '', human: ['Breathy and close; hold “{A}” softly.'], bans: 'No rap or shouting.', ending: '',
      outro: {styles: 'It ends on a fading pad.', cue: 'pad fades out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'alt-rnb--pulse': {
      copy: {oneLine: '느린 새벽 그루브 위에서 노래와 신스가 주고받아요.', start: '깊은 베이스와 드문 드럼이 박자를 만들어요.', chorus: '노래 한 줄마다 가벼운 신스가 대답해요.', end: '모든 소리가 한 박 머물렀다가 후렴이 다시 와요.'},
      stylesArc: ['Slow late-night groove of sub bass and crisp sparse drums from start to end, with airy synth answering the voice.'], stylesSafety: '', human: ['Smooth and breathy, behind the beat; “{A}” is the hook.'], bans: 'No rap or shouting.', ending: '',
      outro: {styles: 'It ends on a last sub bass note.', cue: 'last sub bass note'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'alt-rnb--band-lift': {
      copy: {oneLine: '흐릿한 신스로 시작해서, 마지막 후렴에서 소리가 겹겹이 차올라요.', start: '신스와 목소리로 시작해요.', chorus: '느린 비트가 들어와요.', end: '신스가 겹겹이 쌓여요.'},
      stylesArc: ['Starts with a hazy pad, the slow beat settles in at the chorus, and the final chorus fills with layered pads.'], stylesSafety: '', human: ['Breathy in the verses, warmer in the choruses on “{A}”; the final chorus is the peak.'], bans: 'No rap or shouting.', ending: '',
      outro: {styles: 'It ends with the pads fading.', cue: 'pads fade out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'swing-rnb--intimate': {
      copy: {oneLine: '통통 튀는 건반 위에서 가볍게, 끝까지 작게 불러요.', start: '밝은 건반 화음만 있어요.', chorus: '베이스와 흔들리는 하이햇이 살짝 들어와요.', end: '처음처럼 작게, 건반 화음으로 끝나요.'},
      stylesArc: ['Bright keys and voice with a light swing, with bass in the hooks; it stays small.'], stylesSafety: '', human: ['Smooth and playful; hold “{A}”.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends on a keys chord.', cue: 'keys chord rings out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'swing-rnb--pulse': {
      copy: {oneLine: '처음부터 끝까지 튕기는 셔플 리듬 위에서 노래와 건반이 주고받아요.', start: '드럼 머신과 베이스가 흔들리는 박자를 만들어요.', chorus: '노래 한 줄마다 건반이 짧게 대답해요.', end: '비트가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Bouncy swung groove of drum machine, punchy bass and keys from start to end, with keys stabs answering the voice.'], stylesSafety: '', human: ['Smooth and rhythmic, riding the swing; “{A}” is the catchy hook.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends on one last keys stab.', cue: 'one last keys stab'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'swing-rnb--band-lift': {
      copy: {oneLine: '건반으로 시작해서, 마지막 후렴에서 박수와 함께 꽉 차요.', start: '건반 화음으로 시작해요.', chorus: '흔들리는 비트가 들어와요.', end: '박수와 바쁜 베이스가 더해져요.'},
      stylesArc: ['Starts with keys, the swung beat kicks in at the chorus, and the final chorus is full with claps and busy bass.'], stylesSafety: '', human: ['Smooth in the verses, bright in the choruses on “{A}”; the final chorus is the peak.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends on a final beat hit.', cue: 'final beat hit'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'indie-folk--intimate': {
      copy: {oneLine: '마룻바닥 방에서 기타 하나와 말하듯, 끝까지 작게 불러요.', start: '반복되는 핑거피킹 기타만 있어요.', chorus: '낮은 베이스가 살짝 들어와요.', end: '처음처럼 작게, 기타 화음 하나로 끝나요.'},
      stylesArc: ['Fingerpicked guitar and plain voice in a gentle 6/8 sway; homemade and small all the way.'], stylesSafety: '', human: ['Plain and conversational; hold “{A}” gently.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends on one guitar chord.', cue: 'one guitar chord rings out'}, defaultDelivery: 'plain-talk',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'indie-folk--pulse': {
      copy: {oneLine: '흔들리는 여섯 박 위에서 기타와 노래가 나란히 걸어가요.', start: '기타와 베이스, 작은 타악기가 박자를 만들어요.', chorus: '노래 한 줄마다 기타가 짧게 대답해요.', end: '기타가 한 박 쉬었다가 후렴이 다시 와요.'},
      stylesArc: ['Steady swaying 6/8 groove of fingerpicked guitar, bass and light percussion from start to end.'], stylesSafety: '', human: ['Plain and warm; “{A}” is the hook.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends on the guitar pattern slowing.', cue: 'guitar pattern slows'}, defaultDelivery: 'plain-talk',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'indie-folk--band-lift': {
      copy: {oneLine: '기타 하나로 시작해서, 마지막 후렴에서 오르간 소리까지 따뜻하게 퍼져요.', start: '핑거피킹 기타로 시작해요.', chorus: '베이스와 타악기가 들어와요.', end: '기타를 크게 치고 풍금 소리가 감싸요.'},
      stylesArc: ['Starts with a fingerpicked guitar, bass and percussion join at the chorus, and the final chorus opens with strumming and harmonium.'], stylesSafety: '', human: ['Plain in the verses, warmer in the choruses on “{A}”; the final chorus is the peak.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends with the harmonium fading.', cue: 'harmonium fades'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'pop-punk--intimate': {
      copy: {oneLine: '빠른 기타 하나와 목소리로, 참아 가며 불러요.', start: '맑은 기타를 빠르게 쳐요.', chorus: '베이스와 작은 드럼이 들어와요.', end: '처음처럼 작게, 기타 한 번으로 끝나요.'},
      stylesArc: ['Clean fast guitar and voice, with bass and light drums in the hooks; holding back all the way.'], stylesSafety: '', human: ['Honest and close; hold “{A}”.'], bans: 'No screaming or growls.', ending: '',
      outro: {styles: 'It ends on one guitar chord.', cue: 'one guitar chord'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'pop-punk--pulse': {
      copy: {oneLine: '처음부터 끝까지 빠르게 달리는 팝 펑크예요.', start: '기타와 베이스, 드럼이 처음부터 달려요.', chorus: '노래 한 줄마다 기타 리프가 대답해요.', end: '밴드가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Fast energetic pop punk drive of power chords, bass and punk drums from start to end.'], stylesSafety: '', human: ['Energetic and punchy, on the beat; “{A}” is a sing-along hook.'], bans: 'No screaming or growls.', ending: '',
      outro: {styles: 'It ends on one last band hit.', cue: 'one last band hit'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'pop-punk--band-lift': {
      copy: {oneLine: '맑은 기타로 시작해서, 마지막 후렴에서 다 같이 따라 부르게 터져요.', start: '깨끗한 기타로 시작해요.', chorus: '밴드가 한꺼번에 들어와요.', end: '가장 크게, 따라 부를 후렴이에요.'},
      stylesArc: ['Starts with a clean guitar, the band crashes in at the chorus, and the final chorus is the loudest sing-along.'], stylesSafety: '', human: ['Restrained in the verses, loud and bright in the choruses on “{A}”; the final chorus is the sing-along peak.'], bans: 'No screaming or growls.', ending: '',
      outro: {styles: 'It ends on one big crash.', cue: 'one big crash'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'post-rock--intimate': {
      copy: {oneLine: '딜레이 기타 위에 노래는 조금만, 넓고 조용하게 불러요.', start: '딜레이 기타가 반복 음형을 쳐요.', chorus: '기타가 겹치고 베이스가 길게 울려요.', end: '처음처럼 작게, 메아리가 사라지며 끝나요.'},
      stylesArc: ['Delay guitar patterns and a few quiet sung lines; spacious and small all the way.'], stylesSafety: '', human: ['Few words, soft and distant; hold “{A}”.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends on delay echoes fading.', cue: 'delay echoes fade'}, defaultDelivery: 'soft-breath',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'post-rock--pulse': {
      copy: {oneLine: '같은 기타 음형이 반복되며 최면처럼 흘러가요.', start: '기타와 베이스, 드럼이 반복해요.', chorus: '노래 사이를 딜레이 기타가 채워요.', end: '모든 소리가 한 박 멈췄다가 다시 와요.'},
      stylesArc: ['Steady hypnotic groove of repeating delay guitars, bass and drums, with few sung lines.'], stylesSafety: '', human: ['Few words, calm and distant; “{A}” is the hook.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends on the guitar pattern fading.', cue: 'guitar pattern fades'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'post-rock--band-lift': {
      copy: {oneLine: '기타 하나로 시작해서 한 겹씩 쌓여, 마지막에 거대한 기타 벽이 돼요.', start: '딜레이 기타 하나로 시작해요.', chorus: '기타와 드럼이 천천히 쌓여요.', end: '기타가 벽처럼 쌓이고 심벌이 터져요.'},
      stylesArc: ['Starts with one delay guitar, slowly builds layer by layer, and the final chorus becomes a huge wall of guitars.'], stylesSafety: '', human: ['Soft and distant in the verses, more open in the choruses on “{A}”; the final chorus is the peak.'], bans: 'No rap.', ending: '',
      outro: {styles: 'It ends with the wall of guitars ringing out.', cue: 'guitars ring out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'synth-pop--intimate': {
      copy: {oneLine: '신스 패드 위에서 속삭이듯, 끝까지 작고 포근하게 불러요.', start: '부드러운 신스와 잘게 흐르는 아르페지오만 있어요.', chorus: '낮은 베이스와 작은 하이햇이 살짝 들어와요.', end: '처음처럼 작게, 신스 소리가 천천히 사라지며 끝나요.'},
      stylesArc: ['Soft synth pad and gentle arpeggio under the voice, with light bass and hi-hats in the hooks; it stays small.'], stylesSafety: '', human: ['Light and airy; hold “{A}” softly.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends on a fading synth pad.', cue: 'synth pad fades out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'synth-pop--pulse': {
      copy: {oneLine: '처음부터 끝까지 몸이 움직이는 비트 위에서, 노래와 신스가 주고받아요.', start: '신스 베이스와 전자 드럼이 먼저 박자를 만들어요.', chorus: '노래 한 줄마다 짧은 신스 멜로디가 대답해요.', end: '모든 소리가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Danceable groove of synth bass and electronic drums from start to end, with a catchy synth riff between sung lines.'], stylesSafety: '', human: ['Bright and rhythmic, on the beat; “{A}” is the catchy hook.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends on one last synth riff.', cue: 'one last synth riff'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'synth-pop--band-lift': {
      copy: {oneLine: '잔잔한 신스로 시작해서, 마지막 후렴에서 화려하게 터지는 팝이에요.', start: '부드러운 신스와 가벼운 박자로 시작해요.', chorus: '베이스와 비트가 들어와 밝아져요.', end: '신스가 겹겹이 쌓이고 드럼과 박수가 크게 들어와요.'},
      stylesArc: ['Starts with soft synths, adds bass and beat in the chorus, and the final chorus bursts open with layered synths and full drums.'], stylesSafety: '', human: ['Light in the verses, brighter in the choruses; “{A}” is the catchy hook and the final chorus is the peak.'], bans: 'No rap or ad-libs.', ending: '',
      outro: {styles: 'It ends with the synths fading out.', cue: 'synths fade out'}, defaultDelivery: 'on-beat',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'neo-soul--intimate': {
      copy: {oneLine: '따뜻한 전기 피아노와 목소리로, 귀 옆에서 부르듯 끝까지 작게 불러요.', start: '전기 피아노가 부드러운 화음을 짚고, 다른 악기는 없어요.', chorus: '둥근 베이스가 낮게 깔려요.', end: '처음처럼 작게, 피아노 화음 하나가 남아요.'},
      stylesArc: ['Warm electric piano and voice, with soft bass in the hooks; intimate and relaxed all the way.'], stylesSafety: '', human: ['Smooth and soulful; hold “{A}” gently.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends on a soft electric piano chord.', cue: 'soft electric piano chord rings out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'neo-soul--pulse': {
      copy: {oneLine: '느긋하게 흔들리는 그루브 위에서 노래와 건반이 주고받아요.', start: '베이스와 드럼이 여유 있게 박자를 만들어요.', chorus: '노래 한 줄마다 건반이 짧게 대답해요.', end: '밴드가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Laid-back groove of electric piano, round bass and swung drums from start to end, with keys answering the voice.'], stylesSafety: '', human: ['Smooth and soulful, sitting behind the beat; “{A}” is the hook.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends on one last electric piano lick.', cue: 'one last electric piano lick'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'neo-soul--band-lift': {
      copy: {oneLine: '건반 하나로 시작해서, 마지막 후렴에서 그루브가 가득 차요.', start: '전기 피아노 화음과 낮은 베이스로 시작해요.', chorus: '드럼이 느긋한 그루브로 들어와요.', end: '베이스가 바쁘게 움직이고 화음이 풍성해져요.'},
      stylesArc: ['Starts with soft keys, the groove settles in at the chorus, and the final chorus is fuller and richer.'], stylesSafety: '', human: ['Smooth in the verses, soulful in the choruses with long notes on “{A}”; the final chorus is the peak.'], bans: 'No shouting.', ending: '',
      outro: {styles: 'It ends on a warm electric piano chord.', cue: 'warm electric piano chord rings out'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'alt-rock--intimate': {
      copy: {oneLine: '깨끗한 기타 하나와 목소리로, 끝까지 담담하게 불러요.', start: '맑은 기타가 짧은 리프를 쳐요.', chorus: '베이스와 작은 드럼이 조용히 들어와요.', end: '처음처럼 작게, 기타 화음 하나로 끝나요.'},
      stylesArc: ['Clean electric guitar and voice, with bass and soft drums in the hooks; restrained all the way.'], stylesSafety: '', human: ['Close and honest; hold “{A}”.'], bans: 'No screaming or growls.', ending: '',
      outro: {styles: 'It ends on one clean guitar chord.', cue: 'one clean guitar chord rings out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'alt-rock--pulse': {
      copy: {oneLine: '처음부터 끝까지 달리는 록 밴드 사운드예요.', start: '기타 리프와 베이스, 드럼이 처음부터 같이 달려요.', chorus: '노래 한 줄마다 기타 리프가 대답해요.', end: '밴드가 한 박 멈췄다가 후렴이 다시 와요.'},
      stylesArc: ['Driving rock groove of guitar riff, bass and drums from start to end.'], stylesSafety: '', human: ['Energetic and punchy, on the beat; “{A}” is the hook.'], bans: 'No screaming or growls.', ending: '',
      outro: {styles: 'It ends on one last band hit.', cue: 'one last band hit'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'alt-rock--band-lift': {
      copy: {oneLine: '맑은 기타로 시작해서, 마지막 후렴에서 밴드가 폭발해요.', start: '깨끗한 기타와 낮은 베이스로 시작해요.', chorus: '밴드가 들어와 힘 있게 달려요.', end: '일그러진 기타가 크게 울리고 심벌이 터져요.'},
      stylesArc: ['Starts with a clean guitar, the band kicks in at the chorus, and the final chorus explodes with big distorted guitars.'], stylesSafety: '', human: ['Restrained in the verses, powerful in the choruses on “{A}”; the final chorus is the peak.'], bans: 'No screaming or growls.', ending: '',
      outro: {styles: 'It ends with one big band hit and feedback fading out.', cue: 'one big band hit, feedback fades'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'dream-pop--intimate': {
      copy: {oneLine: '잔향 가득한 기타와 숨 섞인 목소리로, 꿈결처럼 작게 불러요.', start: '잔향이 긴 기타가 천천히 화음을 울려요.', chorus: '부드러운 베이스가 낮게 깔려요.', end: '처음처럼 작게, 잔향이 길게 남으며 끝나요.'},
      stylesArc: ['Hazy reverb guitar and breathy voice, with soft bass in the hooks; floating and small all the way.'], stylesSafety: '', human: ['Airy and breathy; hold “{A}” softly.'], bans: 'No rap or shouting.', ending: '',
      outro: {styles: 'It ends on a fading reverb chord.', cue: 'reverb chord fades'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'dream-pop--pulse': {
      copy: {oneLine: '반짝이는 기타 위에서 가볍게 흔들리듯 흘러가요.', start: '부드러운 베이스와 드럼이 잔잔한 박자를 만들어요.', chorus: '노래 한 줄마다 반짝이는 기타 선율이 대답해요.', end: '모든 소리가 한 박 머물렀다가 후렴이 다시 와요.'},
      stylesArc: ['Gentle steady groove of shimmering guitars, soft bass and drums from start to end.'], stylesSafety: '', human: ['Airy and relaxed, floating over the groove; “{A}” is the hook.'], bans: 'No rap or shouting.', ending: '',
      outro: {styles: 'It ends on a ringing guitar chord.', cue: 'guitar chord rings out'},
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'dream-pop--band-lift': {
      copy: {oneLine: '흐릿하고 조용하게 시작해서, 마지막 후렴에서 기타가 겹겹이 부풀어요.', start: '잔향 긴 기타와 긴 베이스로 시작해요.', chorus: '부드러운 드럼이 들어와 흘러가요.', end: '반짝이는 기타가 겹겹이 쌓이고 심벌이 울려요.'},
      stylesArc: ['Starts hazy and quiet, drifts into a soft groove at the chorus, and the final chorus swells with layered shimmering guitars.'], stylesSafety: '', human: ['Airy in the verses, warmer in the choruses with long notes on “{A}”; the final chorus is the peak.'], bans: 'No rap or shouting.', ending: '',
      outro: {styles: 'It ends in a wash of reverb.', cue: 'wash of reverb fades'}, defaultDelivery: 'heartfelt',
      banWords: ['ad-lib', 'adlib', 'rap ', 'scream'],
    },
    'piano-ballad--intimate': {
      stylesArc: ['Soft piano and voice, with a low cello in the choruses; it stays small and close all the way.'],
      stylesSafety: '',
      human: ['Tender and close; hold “{A}” gently.'],
      bans: 'No belting or ad-libs.',
      ending: '',
      outro: {styles: 'It ends on a single piano note.', cue: 'one {lead} note rings out'},
      copy: {
        oneLine: '피아노 한 대와 목소리로 시작해서, 끝까지 한 사람에게 들려주듯 작게 불러요.',
        start: '피아노가 한 음씩 드문드문 울리고, 다른 악기는 없어요. 목소리가 귀 바로 옆에 있어요.',
        chorus: '피아노가 화음을 나눠 치고, 첼로 한 대가 낮은 음을 길게 깔아요. 노래 줄 사이에는 피아노만 남아요.',
        end: '첫 후렴과 같은 크기로 짧게 끝나요. 마지막 낱말만 바뀌고, 그 뒤에 피아노 한 음이 남아요.',
      },
    },
    'piano-ballad--pulse': {
      copy: {
        oneLine: '잔잔한 드럼과 베이스 위에서, 노래와 피아노가 한 줄씩 주고받아요.',
        start: '베이스와 브러시로 쓰는 드럼이 먼저 박자를 만들고, 피아노 화음이 들어와요.',
        chorus: '노래가 한 줄 부르면, 피아노가 짧은 선율로 대답해요.',
        end: '베이스와 드럼만 네 마디 남았다가 모두 한 박 쉬고, 후렴이 한 번 더 와요. 피아노 대답이 길게 울리며 끝나요.',
      },
      defaultDelivery: 'heartfelt',
      stylesArc: ['Mid-tempo groove of piano, bass and soft brushed drums from start to end, with short piano fills between sung lines.'],
      stylesSafety: '',
      human: ['Smooth and warm, flowing with the groove; “{A}” is the catchy hook.'],
      bans: 'No ad-libs.',
      ending: '',
      outro: {styles: 'It ends on a ringing piano phrase.', cue: 'one last {lead} answer, left ringing'},
      banWords: ['belt', 'ad-lib', 'adlib', 'harmon'],
    },
    // 발라드의 마지막 후렴은 목소리도 함께 열린다(2026-12-18, 드라마 OST 방향). 전조는 하지 않는다.
    'piano-ballad--band-lift': {
      copy: {
        oneLine: '피아노 곁에서 조용히 시작해서, 마지막 후렴에서 현악과 목소리가 함께 벅차올라요.',
        start: '피아노가 화음을 나눠 치고, 첼로 한 대가 낮은 음을 길게 깔아요.',
        chorus: '베이스와 부드러운 드럼이 들어오고, 피아노가 박마다 화음을 짚어요.',
        end: '현악이 넓게 펼쳐지고 드럼도 크게 들어와요. 목소리도 이때 가장 크게 열리고, 끝에는 피아노만 남아요.',
      },
      defaultDelivery: 'heartfelt',
      vocalCues: {finalChorus: 'full voice, emotional peak'},
      stylesArc: ['Starts with soft piano and cello, grows smoothly through the song, and the final chorus soars with full strings and drums.'],
      stylesSafety: '',
      human: ['Soft in the verses, opening up in the choruses with long held notes on “{A}”; the final chorus is the emotional peak.'],
      bans: 'No shouting.',
      ending: '',
      outro: {styles: 'It ends with the piano alone.', cue: '{lead} alone slows down, last chord rings out'},
      banWords: ['shout', 'scream', 'ad-lib', 'adlib'],
    },
  };

  const voices = {
    male: {label: '남성 · 중저음', sentence: 'Adult male mid-low chest voice'},
    female: {label: '여성 · 중저음', sentence: 'Adult female low alto voice'},
    light: {label: '중성 · 밝은 중음', sentence: 'Androgynous midrange voice, light and clear'},
  };
  const deliveries = {
    'plain-talk': {label: '낮고 담담한 대화체', help: '말하듯 낮게, 크게 올리지 않아요.', sentence: 'almost spoken, plain and steady'},
    'soft-breath': {label: '숨이 섞인 작은 목소리', help: '귀 옆에서 말하듯, 숨소리가 들려요.', sentence: 'close and soft, with audible breath'},
    'on-beat': {label: '또박또박 박자에 맞춰', help: '짧게 끊어서, 자음을 또렷하게.', sentence: 'short clipped phrases, crisp consonants'},
    'heartfelt': {label: '마음을 실어 길게', help: '끝소리를 길게 이어, 감정을 담아 불러요.', sentence: 'warm and heartfelt, long phrases'},
  };
  const languages = {
    ko: {label: '한국어', name: 'Korean', adjective: 'Korean '},
    en: {label: 'English', name: 'English', adjective: ''},
    ja: {label: '日本語', name: 'Japanese', adjective: 'Japanese '},
  };
  const extraCues = {'last-beat-empty': () => 'last beat empty', 'space-between-lines': sg => `only ${sg.lead} between lines`, answer: sg => sg.answer.cue, stop: sg => sg.stop.cue};

  const clone = v => JSON.parse(JSON.stringify(v));
  const subgenre = id => subgenres.find(s => s.id === id) || null;
  const concept = id => concepts.find(c => c.id === id) || null;
  const genre = id => genres.find(g => g.id === id) || null;
  const isOpen = (subgenreId) => { const s = subgenre(subgenreId); return !!(s && s.status === 'open' && genre(s.genreId)?.status === 'open'); };

  function fill(text, vars) {
    return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  }

  function avoidSentence(words) {
    if (!words.length) return '';
    return 'No ' + (words.length === 1 ? words[0] : words.slice(0, -1).join(', ') + ' or ' + words.at(-1)) + '.';
  }

  // Screen text of a concept card for the chosen subgenre (falls back to the concept's own text).
  function copyOf(subgenreId, conceptId) {
    const c = concept(conceptId), own = overrides[`${subgenreId}--${conceptId}`]?.copy;
    if (!c) return null;
    const text = k => own?.[k] || c.strip[k].text;
    return {oneLine: own?.oneLine || c.oneLine, start: text('start'), chorus: text('chorus'), end: text('end')};
  }
  const defaultDelivery = (subgenreId, conceptId) => overrides[`${subgenreId}--${conceptId}`]?.defaultDelivery || concept(conceptId)?.defaultDelivery || null;

  // Combination-only values: cues, sentences with placeholders filled (except {A}), slots, defaults.
  function resolve(subgenreId, conceptId) {
    const sg0 = subgenre(subgenreId), c0 = concept(conceptId);
    if (!sg0 || !c0) throw Object.assign(new Error(`unknown pair ${subgenreId}--${conceptId}`), {kind: 'unknown-pair'});
    if (!sg0.levels) throw Object.assign(new Error(`${subgenreId} has no music data yet`), {kind: 'not-open'});
    const key = `${subgenreId}--${conceptId}`, ov = overrides[key] || {};
    const sg = {...sg0, levels: {...sg0.levels, ...(ov.levels || {})}, avoid: ov.avoid || sg0.avoid};
    const {levels: _l, avoid: _a, copy: _c, ...own} = ov;
    const c = {...c0, ...own};
    const vars = {lead: sg.lead, band: sg.band, answer: sg.answer.styles, stop: sg.stop.styles, R: sg.levels.R.styles};
    for (const l of ['0', '1', '2', '3']) vars['L' + l] = sg.levels[l].styles;
    const cueVars = {lead: sg.lead};
    const sections = c.sections.map(s => {
      let cue;
      if (s.level === null) cue = fill(c.outro.cue, cueVars);
      else {
        cue = [sg.levels[s.level].cue, ...s.extras.map(x => extraCues[x](sg))].join(', ');
        if (c.vocalCues[s.id]) cue += '; ' + c.vocalCues[s.id];
      }
      return {...clone(s), cue};
    });
    return clone({
      pairKey: key, genreId: sg.genreId, subgenreId, conceptId,
      bpm: sg.bpm, timeSignature: sg.timeSignature, keyScale: sg.key, defaultDelivery: c.defaultDelivery,
      sections, slotSyllables: c.slotSyllables, finalVariation: c.finalVariation,
      styles: {
        styleLabel: sg.styleLabel, palette: sg.palette, textureOptions: sg.textures,
        arc: c.stylesArc.map(t => fill(t, vars)), safety: fill(c.stylesSafety, vars),
        avoid: avoidSentence(sg.avoid), outro: fill(c.outro.styles, vars),
      },
      human: {lines: c.human.map(t => fill(t, vars)), bans: fill(c.bans, vars), ending: fill(c.ending, vars)},
      checkWords: [...sg.checkWords, ...c.banWords],
      strip: {start: c.strip.start.sections, chorus: c.strip.chorus.sections, end: c.strip.end.sections},
      levelPlayers: Object.fromEntries(Object.entries(sg.levels).map(([k, v]) => [k, v.players])),
    });
  }

  // Integrity + length budget (A-01). countTokens(text) counts with EOS; opts.ditText builds the server template.
  function check(countTokens, opts = {}) {
    const problems = [];
    const p = msg => problems.push(msg);
    const ids = [...genres.map(g => g.id), ...subgenres.map(s => s.id), ...concepts.map(c => c.id)];
    if (new Set(ids).size !== ids.length) p('duplicate id');
    for (const id of ids) if (!/^[a-z][a-z0-9-]*$/.test(id)) p(`bad id ${id}`);
    for (const g of genres) if (subgenres.filter(s => s.genreId === g.id).length !== 3) p(`genre ${g.id} needs 3 subgenres`);
    for (const s of subgenres) {
      if (!genre(s.genreId)) p(`${s.id}: unknown genre ${s.genreId}`);
      if (!(s.bpm >= 30 && s.bpm <= 300)) p(`${s.id}: bpm ${s.bpm}`);
      if (!['4/4', '3/4', '6/8'].includes(s.timeSignature)) p(`${s.id}: time signature`);
      if (!/^[A-G][b#]? (major|minor)$/.test(s.key)) p(`${s.id}: key ${s.key}`);
    }
    if (concepts.length !== 3) p('need 3 concepts');
    for (const key of Object.keys(overrides)) {
      const [sid, cid] = key.split('--');
      if (!subgenre(sid) || !concept(cid)) p(`bad override key ${key}`);
    }
    const SB = opts.SongBrief || (typeof SongBrief !== 'undefined' ? SongBrief : require('./song-brief.js'));
    const ditText = opts.ditText || (typeof DitTokens !== 'undefined' ? DitTokens.ditText : require('./dit-tokens.js').ditText);
    const hook = opts.hook || '열쇠를 쥐고 한참 서 있었어';
    const budget = {};
    for (const s of subgenres.filter(x => isOpen(x.id))) {
      const termsOf = player => s.instrumentTerms[player];
      const has = (text, term) => new RegExp('(^|[^a-z])' + term.replace(/[-]/g, '\\-'), 'i').test(text);
      for (const [lv, L] of Object.entries(s.levels)) {
        // 02: the level *sentence* (styles) names every player; the cue may abbreviate but never names a non-player.
        for (const field of ['styles', 'cue']) {
          if (field === 'styles') for (const pl of L.players) if (!termsOf(pl).some(t => has(L[field], t))) p(`${s.id} level ${lv} ${field}: no term for ${pl}`);
          for (const pl of Object.keys(s.instrumentTerms).filter(x => !L.players.includes(x))) {
            if (termsOf(pl).some(t => has(L[field], t))) p(`${s.id} level ${lv} ${field}: names ${pl} which does not play`);
          }
        }
      }
      if (!/nothing else/.test(s.levels[0].styles)) p(`${s.id} level 0 lacks "nothing else"`);
      for (const c of concepts) {
        const r = resolve(s.id, c.id);
        const all = JSON.stringify([r.sections.map(x => x.cue), r.styles, r.human]);
        if (/\{(?!A\})\w+\}/.test(all)) p(`${r.pairKey}: unfilled placeholder`);
        for (const sec of r.sections) {
          if (sec.vocal === 'sung' && !sec.slots) p(`${r.pairKey} ${sec.id}: sung section without slots`);
          const names = sec.slots ? (typeof sec.slots === 'string' ? [sec.slots.replace(/\[\d+\]$/, '')] : sec.slots) : [];
          for (const n of names) if (!r.slotSyllables[n]) p(`${r.pairKey} ${sec.id}: no syllable range for ${n}`);
        }
        if (c.id === 'band-lift' && r.sections.find(x => x.id === 'finalChorus')?.level !== '3') p('band-lift finalChorus must be level 3');
        if (countTokens) {
          let worst = 0;
          for (const voiceId of Object.keys(voices)) for (const deliveryId of Object.keys(deliveries)) for (const lang of Object.keys(languages)) {
            const brief = SB.buildBrief({genreId: s.genreId, subgenreId: s.id, conceptId: c.id, country: null},
              {story: '', lyricsLanguage: lang, voiceId, deliveryId, deliveryTouched: true, advanced: null}, r);
            const caption = SB.composeStyles(brief.text.styles, {texture: false}) + '\n\n' + SB.composeHuman(brief.text.human, hook, null);
            const n = countTokens(ditText(caption, SB.briefMetas(brief)));
            worst = Math.max(worst, n);
          }
          budget[r.pairKey] = worst;
          if (worst > (opts.target || 240)) p(`${r.pairKey}: required sentences need ${worst} tokens (> ${opts.target || 240})`);
        }
      }
    }
    return {ok: problems.length === 0, problems, budget};
  }

  return {genres, subgenres, concepts, overrides, voices, deliveries, languages, genre, subgenre, concept, isOpen, copyOf, defaultDelivery, resolve, check, avoidSentence};
})();
if (typeof module !== 'undefined') module.exports = Catalog;
