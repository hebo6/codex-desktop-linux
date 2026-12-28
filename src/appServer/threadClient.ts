import type {
  ServerNotification,
  ThreadListParams,
  ThreadListResponse,
  ThreadSectionMoveParams,
  ThreadSectionMoveResponse,
  ThreadReadParams,
  ThreadReadResponse,
  ThreadResumeParams,
  ThreadResumeResponse,
  ThreadTurnsListParams,
  ThreadTurnsListResponse,
  ThreadItemsListParams,
  ThreadItemsListResponse,
  ThreadImageReadParams,
  ThreadImageReadResponse,
  ThreadUnsubscribeParams,
  ThreadUnsubscribeResponse,
  ThreadArchiveParams,
  ThreadArchiveResponse,
  ThreadUnarchiveParams,
  ThreadUnarchiveResponse,
  ThreadDeleteParams,
  ThreadDeleteResponse,
  ThreadForkParams,
  ThreadForkResponse,
} from "../protocol/generated";
import type {
  RequestHandle,
  ResultValidator,
  ServerNotificationHandler,
} from "../protocol/rpc";
import {
  validateThreadListResponse,
  validateThreadSectionMoveResponse,
  validateThreadReadResponse,
  validateThreadResumeResponse,
  validateThreadTurnsListResponse,
  validateThreadItemsListResponse,
  validateThreadImageReadResponse,
  validateThreadUnsubscribeResponse,
  validateThreadArchiveResponse,
  validateThreadUnarchiveResponse,
  validateThreadDeleteResponse,
  validateThreadForkResponse,
} from "../protocol/validation";
import type { AppServerSession } from "./session";
import { beginConversationLoadMeasurement } from "../diagnostics/conversationLoadDiagnostics";

export const RECENT_THREAD_PAGE_SIZE = 50;
export const THREAD_TURN_PAGE_SIZE = 25;
export const THREAD_ITEM_PAGE_SIZE = 100;
// app-server 为内置 Pinned Section 保留的稳定标识
export const PINNED_THREAD_SECTION_ID = "01984de2-8f74-7c91-a3b2-5c5e937cf318";

export interface RecentThreadPageOptions {
  readonly archived?: boolean;
  readonly cursor?: string | null;
  readonly cwd?: string;
  readonly limit?: number;
}

export class AppServerThreadClient {
  constructor(
    private readonly session: Pick<
      AppServerSession,
      "sendRequest" | "subscribeNotifications"
    >,
    private readonly onThreadRestored?: (threadId: string) => void,
  ) {}

  subscribeNotifications(
    handler: (notification: ServerNotification) => void,
  ): () => void {
    const notificationHandler: ServerNotificationHandler = handler;
    return this.session.subscribeNotifications(notificationHandler);
  }

  listRecentThreads(
    options: RecentThreadPageOptions = {},
  ): RequestHandle<ThreadListResponse> {
    const params: ThreadListParams = {
      archived: options.archived ?? false,
      limit: options.limit ?? RECENT_THREAD_PAGE_SIZE,
      sortDirection: "desc",
      sortKey: "recency_at",
      ...(options.cursor === undefined ? {} : { cursor: options.cursor }),
      ...(options.cwd === undefined ? {} : { cwd: options.cwd }),
    };
    return this.session.sendRequest({
      method: "thread/list",
      params,
      validateResult: threadListResponseValidator,
    });
  }

  listPinnedThreads(cursor?: string | null): RequestHandle<ThreadListResponse> {
    const params: ThreadListParams = {
      archived: false,
      limit: RECENT_THREAD_PAGE_SIZE,
      sectionId: PINNED_THREAD_SECTION_ID,
      sortDirection: "asc",
      sortKey: "section_position",
      ...(cursor === undefined ? {} : { cursor }),
    };
    return this.session.sendRequest({
      method: "thread/list",
      params,
      validateResult: threadListResponseValidator,
    });
  }

  listSubAgentThreads(
    ancestorThreadId: string,
    cursor: string | null = null,
  ): RequestHandle<ThreadListResponse> {
    return this.session.sendRequest({
      method: "thread/list",
      params: {
        ancestorThreadId,
        cursor,
        limit: RECENT_THREAD_PAGE_SIZE,
        sourceKinds: ["subAgentThreadSpawn"],
        sortKey: "created_at",
        sortDirection: "asc",
      } satisfies ThreadListParams,
      validateResult: threadListResponseValidator,
    });
  }

  listLatestThreadTurn(
    threadId: string,
    itemsView: "notLoaded" | "summary" = "notLoaded",
  ): RequestHandle<ThreadTurnsListResponse> {
    return this.session.sendRequest({
      method: "thread/turns/list",
      params: {
        threadId,
        limit: 1,
        itemsView,
        sortDirection: "desc",
        ...(itemsView === "summary" ? { deferImages: true } : {}),
      } satisfies ThreadTurnsListParams,
      validateResult: threadTurnsListResponseValidator,
    });
  }

  readThread(
    threadId: string,
    includeTurns = false,
  ): RequestHandle<ThreadReadResponse> {
    const params: ThreadReadParams = { threadId, includeTurns };
    return this.session.sendRequest({
      method: "thread/read",
      params,
      validateResult: threadReadResponseValidator,
    });
  }

  resumeThread(threadId: string): RequestHandle<ThreadResumeResponse> {
    const params: ThreadResumeParams = {
      threadId,
      excludeTurns: true,
      initialTurnsPage: {
        itemsView: "summary",
        limit: THREAD_TURN_PAGE_SIZE,
        sortDirection: "desc",
      },
    };
    const measurement = beginConversationLoadMeasurement();
    try {
      const request = this.session.sendRequest({
        method: "thread/resume",
        params,
        validateResult: threadResumeResponseValidator,
        onResponseTiming: measurement.recordResponseTiming,
      });
      void request.result.then(
        (response) => {
          measurement.recordResponse(response);
          if (!response.thread.ephemeral && response.thread.historyMode === "paginated") {
            this.onThreadRestored?.(threadId);
          }
        },
        measurement.recordFailure,
      );
      return request;
    } catch (error) {
      measurement.recordFailure();
      throw error;
    }
  }

  listThreadTurns(
    threadId: string,
    cursor: string,
  ): RequestHandle<ThreadTurnsListResponse> {
    const params: ThreadTurnsListParams = {
      threadId,
      cursor,
      deferImages: true,
      itemsView: "summary",
      limit: THREAD_TURN_PAGE_SIZE,
      sortDirection: "desc",
    };
    return this.session.sendRequest({
      method: "thread/turns/list",
      params,
      validateResult: threadTurnsListResponseValidator,
    });
  }

  listThreadItems(
    threadId: string,
    turnId: string,
    cursor: string | null = null,
  ): RequestHandle<ThreadItemsListResponse> {
    const params: ThreadItemsListParams = {
      threadId,
      turnId,
      deferImages: true,
      limit: THREAD_ITEM_PAGE_SIZE,
      sortDirection: "asc",
      ...(cursor === null ? {} : { cursor }),
    };
    return this.session.sendRequest({
      method: "thread/items/list",
      params,
      validateResult: threadItemsListResponseValidator,
    });
  }

  readThreadImage(
    params: ThreadImageReadParams,
  ): RequestHandle<ThreadImageReadResponse> {
    const requestParams: ThreadImageReadParams = {
      threadId: params.threadId,
      turnId: params.turnId,
      itemId: params.itemId,
      index: params.index,
      ...(params.sourceKey !== undefined && params.sourceKey !== null
        ? { sourceKey: params.sourceKey }
        : {}),
    };
    return this.session.sendRequest({
      method: "thread/images/read",
      params: requestParams,
      validateResult: threadImageReadResponseValidator,
    });
  }

  unsubscribeThread(threadId: string): RequestHandle<ThreadUnsubscribeResponse> {
    const params: ThreadUnsubscribeParams = { threadId };
    return this.session.sendRequest({
      method: "thread/unsubscribe",
      params,
      validateResult: threadUnsubscribeResponseValidator,
    });
  }

  archiveThread(threadId: string): RequestHandle<ThreadArchiveResponse> {
    const params: ThreadArchiveParams = { threadId };
    return this.session.sendRequest({
      method: "thread/archive",
      params,
      validateResult: threadArchiveResponseValidator,
    });
  }

  unarchiveThread(threadId: string): RequestHandle<ThreadUnarchiveResponse> {
    const params: ThreadUnarchiveParams = { threadId };
    return this.session.sendRequest({
      method: "thread/unarchive",
      params,
      validateResult: threadUnarchiveResponseValidator,
    });
  }

  deleteThread(threadId: string): RequestHandle<ThreadDeleteResponse> {
    const params: ThreadDeleteParams = { threadId };
    return this.session.sendRequest({
      method: "thread/delete",
      params,
      validateResult: threadDeleteResponseValidator,
    });
  }

  setThreadPinned(
    threadId: string,
    pinned: boolean,
    beforeThreadId: string | null = null,
  ): RequestHandle<ThreadSectionMoveResponse> {
    const params: ThreadSectionMoveParams = {
      beforeThreadId: pinned ? beforeThreadId : null,
      sectionId: pinned ? PINNED_THREAD_SECTION_ID : null,
      threadId,
    };
    return this.session.sendRequest({
      method: "thread/section/move",
      params,
      validateResult: threadSectionMoveResponseValidator,
    });
  }

  forkThread(threadId: string, lastTurnId: string): RequestHandle<ThreadForkResponse> {
    const params: ThreadForkParams = {
      threadId,
      lastTurnId,
      excludeTurns: true,
    };
    return this.session.sendRequest({
      method: "thread/fork",
      params,
      validateResult: threadForkResponseValidator,
    });
  }
}

const threadListResponseValidator: ResultValidator<ThreadListResponse> =
  validateThreadListResponse;
const threadSectionMoveResponseValidator: ResultValidator<ThreadSectionMoveResponse> =
  validateThreadSectionMoveResponse;
const threadReadResponseValidator: ResultValidator<ThreadReadResponse> =
  validateThreadReadResponse;
const threadResumeResponseValidator: ResultValidator<ThreadResumeResponse> =
  validateThreadResumeResponse;
const threadTurnsListResponseValidator: ResultValidator<ThreadTurnsListResponse> =
  validateThreadTurnsListResponse;
const threadItemsListResponseValidator: ResultValidator<ThreadItemsListResponse> =
  validateThreadItemsListResponse;
const threadImageReadResponseValidator: ResultValidator<ThreadImageReadResponse> =
  validateThreadImageReadResponse;
const threadUnsubscribeResponseValidator: ResultValidator<ThreadUnsubscribeResponse> =
  validateThreadUnsubscribeResponse;
const threadArchiveResponseValidator: ResultValidator<ThreadArchiveResponse> =
  validateThreadArchiveResponse;
const threadUnarchiveResponseValidator: ResultValidator<ThreadUnarchiveResponse> =
  validateThreadUnarchiveResponse;
const threadDeleteResponseValidator: ResultValidator<ThreadDeleteResponse> =
  validateThreadDeleteResponse;
const threadForkResponseValidator: ResultValidator<ThreadForkResponse> =
  validateThreadForkResponse;
