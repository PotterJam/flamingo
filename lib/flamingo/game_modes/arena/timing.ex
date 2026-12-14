defmodule Flamingo.GameModes.Arena.Timing do
  require Logger

  def new(now), do: %{since: now, ticks: 0, late: 0, max_lag: 0, max_work: 0}

  def record(stats, room, due, started) do
    now = System.monotonic_time(:millisecond)
    elapsed = now - stats.since
    lag = started - due

    stats = %{
      stats
      | ticks: stats.ticks + 1,
        late: stats.late + if(lag * room.ticker.rate >= 1000, do: 1, else: 0),
        max_lag: max(stats.max_lag, lag),
        max_work: max(stats.max_work, now - started)
    }

    if elapsed >= 10_000 or room.game.phase == :ended do
      game = room.game

      Logger.info(fn ->
        "Arena room=#{room.room_id} map=#{game.level.layout.id} round=#{game.round} " <>
          "clients=#{map_size(room.channels)} bots=#{map_size(game.bots)} " <>
          "ticks=#{stats.ticks} elapsed_ms=#{elapsed} late_ticks=#{stats.late} " <>
          "max_lag_ms=#{stats.max_lag} max_work_ms=#{stats.max_work}"
      end)

      new(now)
    else
      stats
    end
  end
end
