# GOM (Galaxy Organization Modeling)

조직을 별과 행성으로 나타내 보는 3D 파일럿입니다. 이름과 배치는 모두 가상입니다.

| 파일 | 내용 |
|---|---|
| `index.html` | 성계. 솔이 모아 둘레를 5바퀴 돕니다 |
| `table.html` | 별 등급표. 항성 7등급과 행성 8종 |

두 파일 모두 더블클릭하면 브라우저에서 열립니다.

## 고치는 법

1. [Node.js](https://nodejs.org)를 설치합니다.
2. 이 폴더에서 처음 한 번만 `npm install`을 실행합니다.
3. `src/` 안의 파일을 고칩니다.
4. `npm run build`를 실행하면 `index.html`과 `table.html`이 새로 만들어집니다.

| 고칠 것 | 파일 |
|---|---|
| 이름, 크기, 궤도, 활성 여부, 공전 수 | `src/system/data.js` |
| 등급표의 설명과 해당하는 이름 | `src/table/data.js` |
| 움직임, 카메라, 버튼 | `src/system/main.js`, `src/table/main.js` |
| 성계의 별과 행성 표면 | `src/system/shaders.js` |
| 화면 글자와 배치 | 각 폴더의 `template.html` |

`index.html`과 `table.html`은 자동으로 만들어지는 파일이라, 직접 고치면 다음 빌드 때 사라집니다.
