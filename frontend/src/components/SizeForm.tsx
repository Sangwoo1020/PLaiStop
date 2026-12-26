/** 자바스크립트 없이도 동작하는 규격 입력. /go 가 입력을 읽어 규격 주소로 보낸다. */
export function SizeForm({ defaultValue = "", error }: { defaultValue?: string; error?: string }) {
  return (
    <div>
      <form className="size-form" action="/go" method="get" role="search">
        <label htmlFor="q" style={{ position: "absolute", left: -9999 }}>
          타이어 규격
        </label>
        <input
          id="q"
          name="q"
          inputMode="text"
          autoComplete="off"
          placeholder="225/55R17"
          defaultValue={defaultValue}
          aria-describedby="q-hint"
          required
        />
        <button type="submit">보기</button>
      </form>
      <p id="q-hint" className="hint">
        타이어 옆면에 적힌 숫자입니다. 예: 225/55R17, 225 55 17
      </p>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
