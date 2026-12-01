# Calibration runs — excluded from final performance figures

The following Linux Actions artifacts are retained because their raw rows show how the UI probes were corrected. They are calibration evidence, not product timing evidence; only run 46540668151 feeds the final comparison.

| Run | Artifact ID | GitHub SHA-256 | Calibration issue |
|---|---:|---|---|
| 46535643591 | 15433559661 | `d1c19d9a7569650fe814ed64dfe622270af2de97ba1c1fdf498cb7dfd35529bc` | Initial probes required test-only markers, visible desktop navigation, and token preview for every palette. |
| 46538634909 | 15434528731 | `1d09578a25ced9c01eae244e715cebaea4d03ef809e8da1a77c528fd73823f96` | Navigation wait too short for the typography comparison and details used a non-search path on current UI. |
| 46539545931 | 15436166597 | `436a917113de675afb6acfb0138e9f75e2028a69a51413cad29c2920cdc79d38` | Same-page baseline path was mistaken for unsupported and baseline multi-detail path required the existing card UI. |
| 46539809097 | 15436161592 | `fbfcdbce7a387726a8d43261b66cada4ccc05fb44247e227f15d86300657e179` | Mobile detail breadcrumb visibility and current card-list navigation required environment-specific stable UI paths. |

Each downloaded ZIP is checked against the GitHub artifact digest above. Their timeouts, unsupported classifications, and partial successes remain in the raw artifacts and are deliberately excluded from the final performance medians.
