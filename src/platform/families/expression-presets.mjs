const cases=[
  {
    "id": "waveform",
    "kind": "waveform",
    "label": "오디오 파형",
    "description": "합성 진폭과 모의 재생 위치",
    "input": {
      "kind": "waveform",
      "title": "오디오 파형",
      "data": {
        "duration": 80,
        "samples": [
          8,
          24,
          42,
          72,
          46,
          20,
          8,
          52,
          76,
          34,
          18,
          10,
          48,
          85,
          63,
          29,
          14,
          42,
          61,
          23,
          9,
          36,
          69,
          48,
          12,
          29,
          71,
          37,
          20,
          8,
          4,
          14
        ],
        "position": 20
      }
    }
  },
  {
    "id": "waveform-empty",
    "kind": "waveform",
    "label": "파형 기록 없음",
    "description": "미수집 상태",
    "input": {
      "kind": "waveform",
      "title": "파형 기록 없음",
      "data": {
        "duration": 80,
        "samples": [],
        "position": 0
      }
    }
  },
  {
    "id": "layers",
    "kind": "layers",
    "label": "레이어 편집",
    "description": "잠금·표시·순서 초안",
    "input": {
      "kind": "layers",
      "title": "레이어 편집",
      "data": {
        "layers": [
          {
            "id": "background",
            "label": "배경",
            "x": 0,
            "y": 0,
            "w": 100,
            "h": 100,
            "tone": "info",
            "visible": true,
            "locked": true
          },
          {
            "id": "panel",
            "label": "메인 패널",
            "x": 12,
            "y": 15,
            "w": 76,
            "h": 70,
            "tone": "action",
            "visible": true,
            "locked": false
          },
          {
            "id": "accent",
            "label": "강조 레이어",
            "x": 52,
            "y": 35,
            "w": 32,
            "h": 28,
            "tone": "warning",
            "visible": true,
            "locked": false
          }
        ]
      }
    }
  },
  {
    "id": "inventory",
    "kind": "inventory",
    "label": "게임 인벤토리",
    "description": "슬롯·수량·희소성",
    "input": {
      "kind": "inventory",
      "title": "게임 인벤토리",
      "data": {
        "capacity": 12,
        "items": [
          {
            "id": "map",
            "label": "지도",
            "slot": 1,
            "quantity": 1,
            "rarity": "common"
          },
          {
            "id": "crystal",
            "label": "결정",
            "slot": 4,
            "quantity": 7,
            "rarity": "rare"
          },
          {
            "id": "key",
            "label": "열쇠",
            "slot": 7,
            "quantity": 1,
            "rarity": "unique"
          }
        ]
      }
    }
  },
  {
    "id": "portfolio",
    "kind": "portfolio",
    "label": "작품 전시",
    "description": "비율이 다른 합성 작품",
    "input": {
      "kind": "portfolio",
      "title": "작품 전시",
      "data": {
        "works": [
          {
            "id": "north",
            "label": "North",
            "description": "공간의 경계를 다루는 편집형 견본",
            "year": 2026,
            "ratio": "wide",
            "tone": "action"
          },
          {
            "id": "field",
            "label": "Field",
            "description": "수직 구성과 반복",
            "year": 2025,
            "ratio": "tall",
            "tone": "info"
          },
          {
            "id": "form",
            "label": "Form",
            "description": "기하학적 대비",
            "year": 2026,
            "ratio": "square",
            "tone": "warning"
          }
        ]
      }
    }
  },
  {
    "id": "interval",
    "kind": "interval",
    "label": "측정 범위 비교",
    "description": "측정값·하한·상한·결측",
    "input": {
      "kind": "interval",
      "title": "측정 범위 비교",
      "data": {
        "unit": "ms",
        "rows": [
          {
            "id": "a",
            "label": "대조군",
            "low": 35,
            "value": 50,
            "high": 68
          },
          {
            "id": "b",
            "label": "실험군 A",
            "low": 12,
            "value": 24,
            "high": 40
          },
          {
            "id": "c",
            "label": "실험군 B",
            "low": null,
            "value": null,
            "high": null
          }
        ]
      }
    }
  },
  {
    "id": "boxplot",
    "kind": "boxplot",
    "label": "분포 요약",
    "description": "분위수와 관측 수",
    "input": {
      "kind": "boxplot",
      "title": "분포 요약",
      "data": {
        "unit": "ms",
        "groups": [
          {
            "id": "a",
            "label": "A",
            "samples": [
              12,
              17,
              18,
              21,
              22,
              29,
              41
            ]
          },
          {
            "id": "b",
            "label": "B",
            "samples": [
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              14
            ]
          },
          {
            "id": "c",
            "label": "C",
            "samples": []
          }
        ]
      }
    }
  },
  {
    "id": "matrix",
    "kind": "matrix",
    "label": "관측 행렬",
    "description": "음수·0·미수집 구별",
    "input": {
      "kind": "matrix",
      "title": "관측 행렬",
      "data": {
        "unit": "ms",
        "columns": [
          {
            "id": "mon",
            "label": "월"
          },
          {
            "id": "tue",
            "label": "화"
          },
          {
            "id": "wed",
            "label": "수"
          }
        ],
        "rows": [
          {
            "id": "a",
            "label": "서비스 A",
            "values": [
              -5,
              0,
              20
            ]
          },
          {
            "id": "b",
            "label": "서비스 B",
            "values": [
              null,
              12,
              31
            ]
          },
          {
            "id": "c",
            "label": "서비스 C",
            "values": [
              8,
              null,
              0
            ]
          }
        ]
      }
    }
  }
];
export const EXPRESSION_PRESETS=Object.freeze(cases.map(({id,kind,label,description})=>Object.freeze({id,kind,label,description})));
export function expressionPresetInput(id){const p=cases.find(x=>x.id===id);return p?JSON.parse(JSON.stringify(p.input)):null;}
