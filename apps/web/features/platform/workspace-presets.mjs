// Bounded, synthetic workspace presets. Parity with the Core adapter is tested.
export const API_WORKSPACE_PRESETS = {
  "timeout": {
    "purpose": "work-dashboard",
    "pattern": "dashboard-grid",
    "candidates": 1,
    "mode": "light",
    "content": {
      "title": "API 요청 추적",
      "description": "기록된 요청·응답 정보의 읽기 전용 견본 · 실제 HTTP 전송 없음",
      "kpis": [
        {
          "label": "결과",
          "value": "시간 초과"
        },
        {
          "label": "HTTP 상태",
          "value": "없음"
        },
        {
          "label": "경과 시간",
          "value": "3000",
          "unit": "ms"
        },
        {
          "label": "이벤트",
          "value": "3",
          "unit": "건"
        }
      ]
    },
    "components": [
      {
        "purpose": "purpose:table.inspector",
        "slot": "insights",
        "id": "api-request",
        "content": {
          "title": "요청 정보",
          "items": [
            {
              "key": "메서드",
              "value": "POST"
            },
            {
              "key": "경로 템플릿",
              "value": "/v1/inventory/{warehouseId}/reconciliation"
            },
            {
              "key": "추적 ID",
              "value": "req-demo-04"
            },
            {
              "key": "authorization",
              "value": "[redacted]"
            },
            {
              "key": "content-type",
              "value": "[redacted]"
            },
            {
              "key": "x-request-id",
              "value": "[redacted]"
            }
          ]
        }
      },
      {
        "purpose": "purpose:table.inspector",
        "slot": "insights",
        "id": "api-response",
        "content": {
          "title": "응답 정보",
          "items": [
            {
              "key": "결과",
              "value": "시간 초과"
            },
            {
              "key": "HTTP 상태",
              "value": "없음"
            },
            {
              "key": "경과 시간",
              "value": "3000 ms"
            },
            {
              "key": "기록된 이벤트",
              "value": "3건"
            }
          ]
        }
      },
      {
        "purpose": "purpose:table.log-viewer",
        "slot": "detail",
        "id": "api-events",
        "content": {
          "title": "관측 이벤트",
          "rows": [
            {
              "id": "a",
              "time": "+0 ms",
              "level": "INFO",
              "message": "요청 시작"
            },
            {
              "id": "b",
              "time": "+500 ms",
              "level": "WARN",
              "message": "재시도 예약"
            },
            {
              "id": "c",
              "time": "+3000 ms",
              "level": "ERROR",
              "message": "응답 시간 초과"
            }
          ]
        }
      }
    ]
  },
  "success": {
    "purpose": "work-dashboard",
    "pattern": "dashboard-grid",
    "candidates": 1,
    "mode": "light",
    "content": {
      "title": "API 요청 추적",
      "description": "기록된 요청·응답 정보의 읽기 전용 견본 · 실제 HTTP 전송 없음",
      "kpis": [
        {
          "label": "결과",
          "value": "성공"
        },
        {
          "label": "HTTP 상태",
          "value": "200"
        },
        {
          "label": "경과 시간",
          "value": "42",
          "unit": "ms"
        },
        {
          "label": "이벤트",
          "value": "2",
          "unit": "건"
        }
      ]
    },
    "components": [
      {
        "purpose": "purpose:table.inspector",
        "slot": "insights",
        "id": "api-request",
        "content": {
          "title": "요청 정보",
          "items": [
            {
              "key": "메서드",
              "value": "GET"
            },
            {
              "key": "경로 템플릿",
              "value": "/v1/inventory/{warehouseId}"
            },
            {
              "key": "추적 ID",
              "value": "req-demo-05"
            },
            {
              "key": "accept",
              "value": "[redacted]"
            }
          ]
        }
      },
      {
        "purpose": "purpose:table.inspector",
        "slot": "insights",
        "id": "api-response",
        "content": {
          "title": "응답 정보",
          "items": [
            {
              "key": "결과",
              "value": "성공"
            },
            {
              "key": "HTTP 상태",
              "value": "200"
            },
            {
              "key": "경과 시간",
              "value": "42 ms"
            },
            {
              "key": "기록된 이벤트",
              "value": "2건"
            }
          ]
        }
      },
      {
        "purpose": "purpose:table.log-viewer",
        "slot": "detail",
        "id": "api-events",
        "content": {
          "title": "관측 이벤트",
          "rows": [
            {
              "id": "a",
              "time": "+0 ms",
              "level": "INFO",
              "message": "요청 시작"
            },
            {
              "id": "b",
              "time": "+42 ms",
              "level": "INFO",
              "message": "응답 수신"
            }
          ]
        }
      }
    ]
  },
  "pending": {
    "purpose": "work-dashboard",
    "pattern": "dashboard-grid",
    "candidates": 1,
    "mode": "light",
    "content": {
      "title": "API 요청 추적",
      "description": "기록된 요청·응답 정보의 읽기 전용 견본 · 실제 HTTP 전송 없음",
      "kpis": [
        {
          "label": "결과",
          "value": "응답 대기"
        },
        {
          "label": "HTTP 상태",
          "value": "없음"
        },
        {
          "label": "경과 시간",
          "value": "미확정"
        },
        {
          "label": "이벤트",
          "value": "0",
          "unit": "건"
        }
      ]
    },
    "components": [
      {
        "purpose": "purpose:table.inspector",
        "slot": "insights",
        "id": "api-request",
        "content": {
          "title": "요청 정보",
          "items": [
            {
              "key": "메서드",
              "value": "GET"
            },
            {
              "key": "경로 템플릿",
              "value": "/v1/inventory"
            },
            {
              "key": "추적 ID",
              "value": "req-demo-06"
            }
          ]
        }
      },
      {
        "purpose": "purpose:table.inspector",
        "slot": "insights",
        "id": "api-response",
        "content": {
          "title": "응답 정보",
          "items": [
            {
              "key": "결과",
              "value": "응답 대기"
            },
            {
              "key": "HTTP 상태",
              "value": "없음"
            },
            {
              "key": "경과 시간",
              "value": "미확정"
            },
            {
              "key": "기록된 이벤트",
              "value": "기록 없음"
            }
          ]
        }
      }
    ]
  }
};
