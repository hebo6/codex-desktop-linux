import { describe, expect, it } from "vitest";
import { ServerClock } from "./serverClock";

describe("ServerClock", () => {
  it("收到服务端毫秒时间戳后以本地单调时钟增量推进，不受跨机 NTP 偏移和墙钟回拨影响", () => {
    let mono = 1_000;
    let wall = 1_700_000_000_000;
    const clock = new ServerClock({ nowMono: () => mono, nowWall: () => wall });

    // 未锚定时回退墙钟
    expect(clock.now()).toBe(wall);

    // 服务端比本机快 45 秒
    const serverStart = wall + 45_000;
    clock.observeMs(serverStart);
    expect(clock.now()).toBe(serverStart);

    // 3 秒后即便本机墙钟被 NTP 回拨 20 秒，服务端时间仍按单调时钟精准推进 3 秒
    mono += 3_000;
    wall -= 20_000;
    expect(clock.now()).toBe(serverStart + 3_000);
  });

  it("小幅乱序时间戳不会导致对外时间倒退，大幅跳变会重新锚定", () => {
    let mono = 500;
    const clock = new ServerClock({ nowMono: () => mono, nowWall: () => 0 });

    clock.observeMs(100_000);
    mono += 2_000;
    expect(clock.now()).toBe(102_000);

    // 迟到的旧事件（偏差 -800ms）平滑校准但不回退已发射时间
    clock.observeMs(101_200);
    expect(clock.now()).toBe(102_000);

    // 跨机或重启引起 >5s 大跳变时直接重锚定
    clock.observeMs(200_000);
    expect(clock.now()).toBe(200_000);
    mono += 1_500;
    expect(clock.now()).toBe(201_500);
  });

  it("兼容 turn.startedAt 秒级时间戳，且不被粗糙整秒覆盖精准毫秒锚点", () => {
    let mono = 100;
    const clock = new ServerClock({ nowMono: () => mono, nowWall: () => 0 });

    clock.observeSec(1_700_000_010);
    expect(clock.now()).toBe(1_700_000_010_000);

    mono += 400;
    clock.observeMs(1_700_000_010_650);
    expect(clock.now()).toBe(1_700_000_010_650);

    // 紧接着收到同秒内的秒级时间戳，不应回拉毫秒锚点
    mono += 200;
    clock.observeSec(1_700_000_010);
    expect(clock.now()).toBe(1_700_000_010_850);
  });
});
