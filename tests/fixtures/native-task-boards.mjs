// Synthetic domain-shaped boards. These are not full production pages or registered materials.
export const NATIVE_TASK_BOARDS=[
  {
    "id": "release-review",
    "label": "릴리스 검토",
    "items": [
      {
        "preset": "cascade-select",
        "content": {
          "groups": [
            {
              "id": "build",
              "label": "Build",
              "options": [
                {
                  "id": "lint",
                  "label": "Lint"
                }
              ]
            },
            {
              "id": "release",
              "label": "Release",
              "options": [
                {
                  "id": "preview",
                  "label": "Preview"
                },
                {
                  "id": "publish",
                  "label": "Publish",
                  "disabled": true
                }
              ]
            }
          ],
          "group": "build",
          "option": "lint"
        }
      },
      {
        "preset": "inline-edit",
        "content": {
          "value": "Release checklist"
        }
      },
      {
        "preset": "transition-panel",
        "content": {
          "panels": [
            {
              "label": "Overview",
              "body": "Review release scope."
            },
            {
              "label": "Checks",
              "body": "Confirm build evidence."
            }
          ]
        }
      }
    ],
    "registered": [
      "purpose:card.kpi",
      "purpose:form.grouped-select"
    ]
  },
  {
    "id": "equipment-setup",
    "label": "설비 설정",
    "items": [
      {
        "preset": "cascade-select",
        "content": {
          "groups": [
            {
              "id": "line-a",
              "label": "Line A",
              "options": [
                {
                  "id": "sensor",
                  "label": "Sensor"
                }
              ]
            },
            {
              "id": "line-b",
              "label": "Line B",
              "options": [
                {
                  "id": "motor",
                  "label": "Motor"
                }
              ]
            }
          ],
          "group": "line-a",
          "option": "sensor"
        }
      },
      {
        "preset": "angle-slider",
        "content": {
          "value": 90
        }
      },
      {
        "preset": "tilt-card",
        "content": {
          "label": "Equipment orientation",
          "body": "Inspect the synthetic orientation surface."
        }
      }
    ],
    "registered": [
      "purpose:card.kpi"
    ]
  },
  {
    "id": "agent-monitor",
    "label": "에이전트 상태 검토",
    "items": [
      {
        "preset": "text-morph",
        "content": {
          "labels": [
            "Pending",
            "Review ready"
          ]
        }
      },
      {
        "preset": "text-scramble",
        "content": {
          "labels": [
            "Idle",
            "Trace received"
          ]
        }
      },
      {
        "preset": "tilt-card",
        "content": {
          "label": "Trace summary",
          "body": "Local synthetic status only."
        }
      }
    ],
    "registered": [
      "purpose:card.kpi"
    ]
  },
  {
    "id": "content-publishing",
    "label": "콘텐츠 발행 검토",
    "items": [
      {
        "preset": "text-morph",
        "content": {
          "labels": [
            "Draft",
            "Preview ready"
          ]
        }
      },
      {
        "preset": "text-scramble",
        "content": {
          "labels": [
            "Queued",
            "Assets checked"
          ]
        }
      },
      {
        "preset": "transition-panel",
        "content": {
          "panels": [
            {
              "label": "Draft",
              "body": "Review the text."
            },
            {
              "label": "Preview",
              "body": "Check the synthetic content."
            }
          ]
        }
      }
    ],
    "registered": [
      "purpose:card.kpi"
    ]
  },
  {
    "id": "asset-review",
    "label": "콘텐츠 이미지 검토",
    "items": [
      {
        "preset": "image-crop",
        "content": {
          "crop": {
            "x": 20,
            "y": 20,
            "width": 200,
            "height": 120
          }
        }
      },
      {
        "preset": "signature-pad",
        "content": {
          "strokes": []
        }
      },
      {
        "preset": "inline-edit",
        "content": {
          "value": "Asset title"
        }
      }
    ],
    "registered": [
      "purpose:media.image-comparison"
    ]
  },
  {
    "id": "inspection-media",
    "label": "현장 검사 이미지 검토",
    "items": [
      {
        "preset": "image-crop",
        "content": {
          "crop": {
            "x": 60,
            "y": 30,
            "width": 160,
            "height": 100
          }
        }
      },
      {
        "preset": "signature-pad",
        "content": {
          "strokes": [
            [
              [
                20,
                20
              ],
              [
                40,
                40
              ]
            ]
          ]
        }
      },
      {
        "preset": "angle-slider",
        "content": {
          "value": 135
        }
      }
    ],
    "registered": [
      "purpose:media.image-comparison",
      "purpose:card.kpi"
    ]
  }
];
export function taskBoardRequest(recipe,mode){return {version:1,preset:'native-board',mode,content:{layout:'grid',items:recipe.items.map(item=>({preset:item.preset,content:structuredClone(item.content)})),registered:recipe.registered.map(purpose=>({purpose,visual:'family:quiet'}))}};}
