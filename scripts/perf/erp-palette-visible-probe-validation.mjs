import assert from 'node:assert/strict';

export function validateVisibleBatch({allValues, batchValues, results, domOptions, pendingValues = allValues.filter(value => !batchValues.includes(value))}) {
  assert.equal(allValues.length, 210, 'expected the original 210 palette options');
  assert.equal(new Set(allValues).size, 210, 'the original palette option IDs must be unique');
  assert(batchValues.length > 0 && batchValues.length <= 12, `visible request size ${batchValues.length} must be between 1 and 12`);
  assert.equal(new Set(batchValues).size, batchValues.length, 'visible request IDs must be unique');
  for (const value of batchValues) assert(allValues.includes(value), `unexpected requested option ${value}`);

  assert.equal(results.length, batchValues.length, 'HTTP result count must equal request count');
  const verdicts = new Map();
  for (const result of results) {
    assert(batchValues.includes(result.value), `unexpected result ID ${result.value}`);
    assert.equal(typeof result.ok, 'boolean', `missing boolean verdict for ${result.value}`);
    assert(!verdicts.has(result.value), `duplicate result ID ${result.value}`);
    verdicts.set(result.value, result);
  }
  for (const value of batchValues) assert(verdicts.has(value), `missing HTTP result for ${value}`);

  assert.equal(domOptions.length, 210, 'DOM must retain all 210 palette options');
  assert.deepEqual(domOptions.map(option => option.value), allValues, 'DOM option order and IDs must match the original list');
  const byValue = new Map(domOptions.map(option => [option.value, option]));
  for (const value of batchValues) {
    const result = verdicts.get(value);
    const option = byValue.get(value);
    assert(option, `DOM option missing for ${value}`);
    if (result.ok) {
      assert(option.ariaDisabled === null || option.ariaDisabled === 'false', `active DOM option ${value} has aria-disabled=${option.ariaDisabled}`);
    } else {
      assert.equal(option.ariaDisabled, 'true', `disabled DOM option ${value} must have aria-disabled=true`);
    }
    if (!result.ok) assert.equal(option.title, result.reason, `DOM reason disagrees for ${value}`);
  }
  for (const value of pendingValues) {
    const option = byValue.get(value);
    assert(option, `DOM option missing for ${value}`);
    assert.equal(option.ariaDisabled, 'true', `unrequested option ${value} must remain disabled`);
  }

  return {
    firstEnabledValue: domOptions.map(option => option.value)
      .find(value => batchValues.includes(value) && verdicts.get(value).ok) ?? null,
    unrequestedLockedCount: pendingValues.length,
  };
}

export function validateKeyboardFollowup({targetValue, result, option}) {
  assert.equal(result.value, targetValue, `keyboard HTTP result ID disagrees for ${targetValue}`);
  assert.equal(typeof result.ok, 'boolean', `missing keyboard verdict for ${targetValue}`);
  assert(option, `keyboard DOM option missing for ${targetValue}`);
  assert.equal(option.value, targetValue, `keyboard DOM ID disagrees for ${targetValue}`);
  if (result.ok) {
    assert(option.ariaDisabled === null || option.ariaDisabled === 'false', `active keyboard DOM option ${targetValue} has aria-disabled=${option.ariaDisabled}`);
  } else {
    assert.equal(option.ariaDisabled, 'true', `disabled keyboard DOM option ${targetValue} must have aria-disabled=true`);
  }
  if (!result.ok) assert.equal(option.title, result.reason, `keyboard DOM reason disagrees for ${targetValue}`);
  return {value: targetValue, ok: result.ok, disabled: !result.ok};
}

export function validateRequestTimings({requests, resourceEntries, throughRequestId}) {
  const throughIndex = requests.findIndex(request => request.id === throughRequestId);
  assert(throughIndex >= 0, `missing request ${throughRequestId} for timing milestone`);
  const milestoneRequests = requests.slice(0, throughIndex + 1);
  assert(resourceEntries.length >= milestoneRequests.length, `missing Resource Timing entry for ${milestoneRequests.at(-1).id}`);
  const milestoneEntries = resourceEntries.slice(0, milestoneRequests.length);
  for (let index = 0; index < milestoneEntries.length; index++) {
    const entry = milestoneEntries[index];
    assert(entry, `missing Resource Timing entry for ${milestoneRequests[index].id}`);
    assert(entry.requestStart > 0, `${milestoneRequests[index].id} has no requestStart timing`);
    assert(entry.responseStart > 0, `${milestoneRequests[index].id} has no responseStart timing`);
    assert(entry.responseEnd >= entry.responseStart, `${milestoneRequests[index].id} has invalid responseEnd timing`);
    if (index > 0) {
      assert(milestoneEntries[index - 1].responseEnd <= entry.requestStart,
        `${milestoneRequests[index].id} overlapped its previous batch`);
    }
  }
  return milestoneRequests;
}
