# 내 취향대로 『오만과 편견』 연성기

한 폭씩 직접 고르고 다듬어 나만의 『오만과 편견』을 연성합니다. 취향이 바뀌면 번역과 액자가 함께 바뀝니다.

![스위치를 누를 때마다 번역과 액자가 바뀌는 시연](docs/images/demo.gif)

## 1. 배포 URL

- **체험판 (지금 열려 있음): https://prideandprejudice-kr.github.io**
- 정식판 (2026년 12월 24일 오전 10시 4분 23초에 자동으로 열림): https://my-pride-and-prejudice.github.io

체험판에는 8장 진흙길 장면만 있고, 선지는 모두 양진혁과 클로드가 미리 써 둔 번역입니다. 서버 없이 돌아갑니다. 1장, 엘리자베스의 거절, Gemini가 짓는 선지(Render), 연성 전시실(Supabase)은 정식판에서 열립니다. 두 판은 같은 코드이고 주소를 보고 갈립니다(`front/edition.js`).

## 2. APP 소개

LLM이 번역을 잘하게 된 지금, 번역은 기본이고 남은 것은 취향이라고 보고 만들었습니다. 그래서 번역기가 아니라 연성기입니다.

『오만과 편견』의 서술자는 인물을 액자에 넣어 보여 주듯 이야기합니다. 그래서 번역을 1813년 무렵 리젠시풍 액자에 걸고, 취향이 바뀌면 액자도 바뀌게 했습니다.

| 스위치 | 고를 수 있는 것 |
|---|---|
| 말투 | 해요체 / 하십시오체 / 반말 |
| 호칭 | 양·군 번역투 / 이름만 |
| 직역·의역 | 의역 / 직역 |
| 단위 | 마일·인치 / 미터법 |
| 고어 느낌 | 현대어 / 고풍 |
| 대명사 있유 | 그/그녀/그들 / 그/그/그들 |

스위치마다 액자의 한 부분이 따로 바뀝니다. 어디가 바뀌는지는 앱에서 찾아보세요. 화면에도 일부러 적지 않았습니다.

그리고 일부러 품이 들게 했습니다. AI가 순식간에 만들어 준 것보다 공들여 만든 것에 애착이 간다고 보기 때문입니다. 연성에 들인 시간은 완성 문구에 새겨집니다.

기획은 [PRD.md](PRD.md), 회고는 [retrospective.md](retrospective.md)에 있습니다.

## 3. APP 사용 방법

### 구경하기

1. 위쪽 스위치에서 취향을 고릅니다. 번역과 액자가 바로 바뀌고, 바뀐 낱말이 잠깐 물듭니다.

   ![해요체, 이름만, 의역, 인치, 현대어](docs/images/screen-default.png)

2. **8장 진흙길 장면**에서는 단위 스위치로 글까지 바뀝니다. 아래는 하십시오체, 양·군 번역투, 직역, 미터법, 고풍, 그/그/그들입니다.

   ![고풍스러운 금박 액자](docs/images/screen-antique.png)

### 나만의 판 연성하기

짧게 해 보려면 **8장 진흙길 장면**(3폭, 적어도 3분)을 고르세요. 1장은 8폭이고, **23분도 들이지 않고 끝내려 하면 엘리자베스에게 거절당합니다.**

1. 폭마다 여섯 취향을 모두 정하고 **이 폭 연성하기**를 누릅니다. 체험판에서는 23초 동안 고른 취향대로 액자가 한 부분씩 짜이고, 그동안 원문이 한 문단씩 밝아집니다.

   ![고른 취향대로 액자가 짜이는 화면](docs/images/screen-making.png)

2. 시험지에서 문장마다 선지 다섯 개 가운데 하나를 고르고, 마음에 들지 않으면 손수 고칩니다. 정답은 없습니다. 고른 문장은 오른쪽 액자에 걸리고, 오른쪽 위에 들인 시간이 쌓입니다.

   ![시험지에서 번역을 고르는 화면](docs/images/screen-work.png)

3. 모든 폭을 걸면 전시가 열립니다. 이름과 수식어를 골라 완성 문구를 만들고 카드 그림이나 링크로 나눕니다. 맨 아래에서는 방금 한 일이 ATHI(AI Translation and Human Intervention), 곧 AI와 사람이 함께 옮기고 마지막 결정은 사람이 내리는 번역이었다는 것을 알게 됩니다.

   ![완성 문구와 전시](docs/images/screen-exhibit.png)

### 엘리자베스의 거절 (정식판)

1장을 서둘러 끝내면 엘리자베스가 내가 고른 말투로 거절하고 연성기에서 추방합니다. 다아시처럼 편지를 쓰면 하던 곳으로 돌아올 수 있습니다. 8장 장면에서는 거절당하지 않습니다.

![엘리자베스에게 거절당한 화면](docs/images/screen-refusal.png)

### 연성 전시실 (정식판)

완성 화면에서 **연성 전시실에 걸기**를 누르면 이름, 들인 시간, 수식어가 저장되어 누구나 볼 수 있습니다. 별명을 쓰시길 권합니다. 무료 서버라 처음 열 때 1분쯤 걸릴 수 있고, 서버가 연결되지 않은 동안에는 전시실이 보이지 않습니다.

![연성 전시실 예시 화면](docs/images/screen-hall.png)

### 내 컴퓨터에서 돌리기

Node.js 20 이상이 필요합니다. 따로 설치할 패키지는 없습니다.

```bash
npm start   # http://localhost:3000
npm test
```

### AI 연성과 전시실 켜기

키가 없으면 미리 써 둔 번역이 선지로 나옵니다. Gemini를 연결하면 선지를 AI가 그 자리에서 짓고, "판소리처럼" 같은 한 줄 주문도 쓸 수 있습니다. 실제 키로는 아직 시험하지 못했습니다.

전시실은 Supabase에 저장합니다. 셋 다 무료로 시작할 수 있고, 하나가 없어도 나머지는 돌아갑니다.

1. **Supabase**: 프로젝트를 만들고 SQL Editor에서 [`back/supabase.sql`](back/supabase.sql)을 실행합니다.
2. **Render**: 이 저장소를 Blueprint로 연결하고 아래 값을 환경 변수에 넣습니다.

   | 이름 | 값 |
   |---|---|
   | `GEMINI_API_KEY` | Google AI Studio에서 만든 키 |
   | `SUPABASE_URL` | Supabase 프로젝트 주소 |
   | `SUPABASE_SECRET_KEY` | Supabase의 Secret key (`sb_secret_…`) |

3. Render가 준 주소를 `front/config.js`에 적습니다.

키는 서버의 환경 변수에만 두고 저장소에 올리지 마세요. 내 컴퓨터에서는 `.env.example`을 `.env`로 복사해 채우고 `node --env-file=.env back/server.js`로 켭니다.

## 4. github 폴더 구조

```text
index.html        첫 화면
front/            화면을 움직이는 코드
  app.js          화면 전환, 구경하기
  workshop.js     한 폭씩 연성하기, 들인 시간
  exhibit.js      전시, 완성 문구, 카드 그림
  phrases.js      수식어 30개
  share.js        완성한 판을 링크에 담기
  refusal.js      엘리자베스의 거절과 편지
  hall.js         연성 전시실
  api.js          Render 서버와 주고받기
  edition.js      체험판과 정식판 가르기, 공개 시각
  config.js       Render 서버 주소
  engine.js       취향대로 번역문 만들기
  frame.js        액자 그리기
  data/           원문, 블로그 번역, 네 판의 번역 원고, 8장 선지 원고
back/             Render에서 도는 서버
  server.js       요청 검사, 횟수 제한
  prompt.js       번역 주문서
  gemini.js       Gemini 부르기
  hall.js         Supabase에 전시 기록 읽고 쓰기
  supabase.sql    전시실 표 만들기
render.yaml       Render 배포 설정
test/             자동 테스트
docs/images/      시연 자료
PRD.md            기획
retrospective.md  회고
```

## 글의 출처

- 원문: Jane Austen, *Pride and Prejudice* (1813), 퍼블릭 도메인
- 의역·현대어판: 블로그 [세계문학전집.txt](https://mooryomooryo.blogspot.com/2026/12/pride-and-prejudice-chapter-1-korean-english.html)에 공개한 번역(양진혁·클로드)
- 나머지 판: 클로드가 연성
