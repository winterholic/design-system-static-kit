import {loadReviewQueue} from './load-review-queue.mjs';
import {buildReviewQueue} from './review-queue.mjs';
const result=buildReviewQueue(loadReviewQueue());
console.log(JSON.stringify(result,null,2));
if(!result.ok)process.exitCode=1;
