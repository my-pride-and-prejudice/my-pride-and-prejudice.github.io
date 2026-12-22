# 내 취향대로 『오만과 편견』 연성기

말투, 호칭, 직역과 의역, 단위, 고어 느낌을 고르면 번역과 액자가 함께 바뀝니다.

![스위치를 누를 때마다 번역과 액자가 바뀌는 시연](docs/images/demo.gif)

## 1. 배포 URL

**https://my-pride-and-prejudice.github.io**

## 2. APP 소개

LLM이 번역을 잘하게 된 지금, 번역은 기본이고 남은 것은 취향이라고 보고 만들었습니다. 그래서 번역기가 아니라 연성기입니다.

『오만과 편견』의 서술자는 인물을 액자에 넣어 보여 주듯 이야기합니다. 그래서 번역을 1813년 무렵 리젠시풍 액자에 걸고, 취향이 바뀌면 액자도 바뀌게 했습니다.

| 스위치 | 고를 수 있는 것 | 액자에서 바뀌는 곳 |
|---|---|---|
| 말투 | 해요체 / 하십시오체 / 반말 | 틀 |
| 호칭 | 양·군 번역투 / 이름만 | 명패 |
| 직역·의역 | 의역 / 직역 | 모서리 장식 |
| 단위 | 마일·인치 / 미터법 | 안쪽 눈금 |
| 고어 느낌 | 현대어 / 고풍 | 색과 낡기 |

기획은 [PRD.md](PRD.md), 회고는 [retrospective.md](retrospective.md)에 있습니다.

## 3. APP 사용 방법

1. 위쪽 스위치에서 취향을 고릅니다. 바뀐 낱말이 잠깐 물듭니다.

   ![해요체, 이름만, 의역, 인치, 현대어](docs/images/screen-default.png)

2. **8장 진흙길 장면**으로 옮기면 단위 스위치로 글까지 바뀝니다. 아래는 하십시오체, 양·군 번역투, 직역, 미터법, 고풍입니다.

   ![고풍스러운 금박 액자](docs/images/screen-antique.png)

3. **취향 섞기**를 누르면 무작위 조합이 나옵니다.

   ![반말과 나무 액자](docs/images/screen-banmal.png)

4. **이 취향 링크 복사**로 같은 취향을 다른 사람에게 보낼 수 있습니다.

### 내 컴퓨터에서 돌리기

Node.js 20 이상이 필요합니다. 따로 설치할 패키지는 없습니다.

```bash
npm start   # http://localhost:3000
npm test
```

### 한 줄 주문 켜기 (선택)

"판소리처럼" 같은 주문을 AI가 그 자리에서 연성하는 기능입니다. 서버가 필요해서 위의 배포 주소에서는 보이지 않습니다. 실제 키로는 아직 시험하지 못했습니다.

- 내 컴퓨터: `GEMINI_API_KEY=키 npm start`
- Render: 이 저장소를 Blueprint로 연결하고(`render.yaml`) `GEMINI_API_KEY`를 환경 변수에 넣습니다. 키를 저장소에 올리지 마세요.

## 4. github 폴더 구조

```text
front/            화면 (GitHub Pages에 올라가는 부분)
  app.js          스위치, 원문과 번역 맞추기
  engine.js       취향대로 번역문 만들기
  frame.js        액자 그리기
  data/           원문과 네 판의 번역 원고
back/             한 줄 주문 서버 (선택)
test/             자동 테스트
docs/images/      시연 자료
PRD.md            기획
retrospective.md  회고
```

## 글의 출처

- 원문: Jane Austen, *Pride and Prejudice* (1813), 퍼블릭 도메인
- 의역·현대어판: 블로그 [세계문학전집.txt](https://mooryomooryo.blogspot.com/2026/12/pride-and-prejudice-chapter-1-korean-english.html)에 공개한 번역(양진혁·클로드)이 바탕
- 나머지 판: 클로드가 연성
