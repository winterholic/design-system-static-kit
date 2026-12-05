export function pendingOptionVerdict(options, sequence, message = 'Core 조합 판정 대기') {
  return {
    sequence,
    status: 'pending',
    options: options.map(option => option.value === '' || option.immutable ? option : ({...option, disabled: true, reason: message})),
  };
}

/** Invalidate a verdict synchronously when the URL or option set changes. */
export function optionVerdictForScope(state, options, scope, sequence) {
  if (state?.scope === scope) return state;
  return {...pendingOptionVerdict(options, sequence), scope};
}

/** Preserve the fast synchronous Core path except where a full candidate sweep is deferred. */
export function resolveOptionProbe(option, request, probe, deferred = false, immutable = false) {
  if (immutable || !request || deferred) return option;
  const result = probe(request);
  return result.ok
    ? {...option, disabled: false, reason: undefined}
    : {...option, disabled: true, reason: result.reason};
}

/**
 * Resolve a complete list while preserving the caller's full-state request builder.
 * @template Request
 * @param {Array<{value: string, label: string, disabled?: boolean, reason?: string}>} options
 * @param {(value: string) => Request | null} requestFor
 * @param {(request: Request) => {ok: boolean, reason?: string}} probe
 * @param {boolean} [deferred]
 */
export function resolveOptionList(options, requestFor, probe, deferred = false) {
  return options.map(option => resolveOptionProbe(option, requestFor(option.value), probe, deferred));
}

/**
 * @param {{sequence: number, status: string, options: Array<{value: string, label: string, disabled?: boolean, reason?: string}>}} state
 * @param {number} sequence
 * @param {Array<{value: string, ok: boolean, reason?: string}> | null} results
 * @param {string | null} [failureMessage]
 */
export function settleOptionVerdict(state, sequence, results, failureMessage = null) {
  if (sequence !== state.sequence) return state;
  if (failureMessage || !Array.isArray(results)) {
    return {
      ...state,
      status: 'failed',
      options: state.options.map(option => option.value === '' || option.immutable ? option : ({...option, disabled: true, reason: failureMessage ?? 'Core 판정에 실패했습니다. 다시 열어 재시도하세요.'})),
    };
  }
  const byValue = new Map(results.map(result => [result.value, result]));
  return {
    ...state,
    status: 'ready',
    options: state.options.map(option => {
      if (option.value === '' || option.immutable) return option;
      const verdict = byValue.get(option.value);
      if (!verdict) return {...option, disabled: true, reason: 'Core 판정 응답에 선택지가 없어 비활성화했습니다.'};
      return verdict.ok
        ? {...option, disabled: false, reason: undefined}
        : {...option, disabled: true, reason: verdict.reason || 'Core가 현재 조합을 거부했습니다.'};
    }),
  };
}

/** A popup can move while a batch is in flight. Check the latest visible choices next. */
export function createVisibleOptionQueue() {
  const checked = new Set();
  const failed = new Set();
  let visible = [];
  let running = false;
  return {
    reopen() { failed.clear(); },
    async show(values, load) {
      visible = [...new Set(values)];
      if (running) return;
      running = true;
      try {
        while (true) {
          const batch = visible.filter(value => !checked.has(value) && !failed.has(value)).slice(0, 12);
          if (!batch.length) break;
          const succeeded = await load(batch);
          const settled = succeeded ? checked : failed;
          for (const value of batch) settled.add(value);
        }
      } finally {
        running = false;
      }
    },
  };
}

export function completeOptionBatch(requested, results) {
  return Array.isArray(results) && results.length === requested.length &&
    requested.every(value => results.some(row => row?.value === value && typeof row.ok === 'boolean'));
}

/** Merge just the requested values. Other options may be pending or already checked.
 * @param {string|null} [failureMessage]
 */
export function settleVisibleOptionVerdict(state, requested, results, failureMessage = null) {
  const complete = !failureMessage && completeOptionBatch(requested, results);
  const byValue = new Map(complete ? results.map(row => [row.value, row]) : []);
  const values = new Set(requested);
  return {
    ...state,
    status: complete ? 'partial' : 'failed',
    options: state.options.map(option => {
      if (!values.has(option.value) || option.immutable || !option.value) return option;
      if (!complete) return {...option, disabled: true, reason: failureMessage ?? 'Core 판정에 실패했습니다. 다시 열어 재시도하세요.'};
      const verdict = byValue.get(option.value);
      return verdict.ok
        ? {...option, disabled: false, reason: undefined}
        : {...option, disabled: true, reason: verdict.reason || 'Core가 현재 조합을 거부했습니다.'};
    }),
  };
}
