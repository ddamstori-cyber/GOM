# GOM (Galaxy Organization Modeling)

조직을 별과 행성으로 나타내 보는 3D 파일럿입니다. 이름과 배치는 모두 가상입니다.

| 파일 | 내용 |
|---|---|
| `index.html` | 성계. 가온 성계가 모아 성계를 감싸고, 천체 16개가 돕니다. 우주, 유리, 모형, 도면 네 가지 스타일 |
| `table.html` | 별 등급표. 항성 7등급과 행성 8종 |

두 파일 모두 더블클릭하면 브라우저에서 열립니다.

## 조작

| 키 | 하는 일 |
|---|---|
| 1, 2, 3, 4 | 우주, 유리, 모형, 도면 |
| 스페이스 | 재생, 정지 |
| H | UI 끄기, 켜기 |
| F | 풀스크린 |
| R | 재접속 (오프닝 다시 보기) |
| Esc | 전체 보기, 추적 해제 |

천체를 누르면 가까이 가고, 다시 누르면 풀립니다. 오른쪽 아래 다이얼을 끌면 카메라가 돕니다. 폰에서는 아래 창을 밀어 올리면 자세한 값과 목록이 나옵니다.

청백색 항성은 활성, 금색 항성은 톤다운 상태입니다.

## 고치는 법

1. [Node.js](https://nodejs.org)를 설치합니다.
2. 이 폴더에서 처음 한 번만 `npm install`을 실행합니다.
3. `src/` 안의 파일을 고칩니다.
4. `npm run build`를 실행하면 `index.html`과 `table.html`이 새로 만들어집니다.

| 고칠 것 | 파일 |
|---|---|
| 이름, 크기, 궤도, 활성 여부, 공전 수 | `src/system/data.js` |
| 성계의 간격과 자리, 항성 색 | `src/system/data.js`의 `성계들`, `항성색` |
| 등급표의 설명과 해당하는 이름 | `src/table/data.js` |
| 움직임, 카메라, 버튼 | `src/system/main.js`, `src/table/main.js` |
| 우주 스타일의 항성 표면과 빛무리 | `src/system/shaders.js` |
| 우주 스타일의 행성 표면 | `src/system/surface.js` |
| 유리, 모형, 도면 스타일 | `src/system/styles.js` |
| 스타일별 색 | `src/system/data.js`의 `스타일색` |
| 받는 빛, 가려짐, 관측 기록 계산 | `src/system/observe.js` |
| 화면 글자와 배치 | 각 폴더의 `template.html` |

`index.html`과 `table.html`은 자동으로 만들어지는 파일이라, 직접 고치면 다음 빌드 때 사라집니다.
