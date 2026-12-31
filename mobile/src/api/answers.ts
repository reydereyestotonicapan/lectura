import client from './client';
import { SubmitResponse } from '../types/api';
import { AnswerPayload, queueAnswers } from '../offline/outbox';
import { keepAnswered } from '../offline/bundle';
import { isNetworkError } from '../offline/store';

export async function submitAnswers(
  dayId: number,
  answers: AnswerPayload[],
): Promise<SubmitResponse> {
  const { data } = await client.post(`/readings/${dayId}/answers`, { answers });
  keepAnswered(dayId, answers.map((a) => a.question_id));
  return data;
}

export type SubmitOutcome = { status: 'sent'; response: SubmitResponse } | { status: 'queued' };

/** Send the answers, or keep them to send later when there is no connection. */
export async function submitOrQueueAnswers(dayId: number, answers: AnswerPayload[]): Promise<SubmitOutcome> {
  try {
    return { status: 'sent', response: await submitAnswers(dayId, answers) };
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    await queueAnswers(dayId, answers);
    return { status: 'queued' };
  }
}
