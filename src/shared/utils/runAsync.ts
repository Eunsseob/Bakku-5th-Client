type RunAsyncOptions = {
  /** 실패했을 때. 없으면 에러를 그대로 다시 던진다 */
  onError?: (error: unknown) => void;
  /** 성공 · 실패와 상관없이 마지막에 (finally) */
  onFinally?: () => void | Promise<void>;
};

/**
 * 컴포넌트 · 훅 안에서 try/catch/finally 대신 쓴다.
 *
 * React Compiler(1.0)는 컴포넌트 안에 `try … finally`, `try` 블록 안의 `throw`,
 * `try` 블록 안의 조건식(?: · && · ?.) 이 하나라도 있으면 그 컴포넌트 전체를 최적화하지 않는다.
 * 그러면 상태 하나만 바뀌어도 화면 전체를 매번 다시 그린다. 이 함수는 컴포넌트 밖에 있어서
 * try 를 여기로 옮기면 컴포넌트는 그대로 최적화된다.
 *
 * task 안에서는 throw · 조건식을 자유롭게 써도 된다. 실패하면 onError 를 부르고 undefined 를 돌려준다.
 */
export async function runAsync<T>(
  task: () => Promise<T>,
  { onError, onFinally }: RunAsyncOptions = {},
): Promise<T | undefined> {
  try {
    return await task();
  } catch (error) {
    if (!onError) throw error;
    onError(error);
    return undefined;
  } finally {
    await onFinally?.();
  }
}
