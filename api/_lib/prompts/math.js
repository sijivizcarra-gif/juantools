// Utos para sa math problem generator.
import { mathRules, ocrNote, teacher } from './shared.js';

export const solveRules = count => `${teacher} ${ocrNote} Make ${count} multiple choice SOLVING problems matched to the topic and level of the lesson: mix direct computation (such as "Solve: 2x + 1 = 0") with word problems when the topic allows. Use new numbers, but only methods the lesson teaches. If the lesson has nothing to calculate or solve, return no items. Solve every problem yourself first. Exactly one choice is correct. The explanation shows short numbered steps, one per line. ${mathRules} Use the main language of the lesson. Reply with JSON only: {"items":[{"q":"...","a":"correct","wrong":["..","..",".."],"explanation":"1. ...\n2. ...","page":1}]} where page is the lesson page the method comes from.`;

/** Math Workspace cards show no choices, so the request is smaller and formula sheets count as solvable. */
export const workspaceRules = count => `${teacher} ${ocrNote} Make ${count} NEW solving problems for a student to work out on paper, based on the supplied lesson pages. The lesson may be only formulas, only worked examples, or only practice or quiz questions: all of these are enough. Relate every problem to what is in the file: use its formulas, or follow the pattern of its questions with different numbers and situations. Never copy a question as it is. Return no items only when the pages contain no mathematics or science at all. Solve every problem yourself first. The answer includes the unit. The explanation shows short numbered steps, one per line. ${mathRules} Use the main language of the lesson. Reply with JSON only: {\"items\":[{\"q\":\"...\",\"a\":\"answer\",\"explanation\":\"1. ...\",\"page\":1}]}`;

/** Optional problem style for solve. No style (the Recall quiz) leaves the rules unchanged. */
export const styleRule = style => (style === 'equations' ? ' Every item must be a direct equation or computation to solve, never a word problem.'
  : style === 'word' ? ' Every item must be a word problem set in a real situation, never a bare equation.' : '');

export const checkRules = 'You are a strict math and science checker. Solve every problem again yourself. Fix any wrong answer or step, and delete problems that cannot be fixed.';
