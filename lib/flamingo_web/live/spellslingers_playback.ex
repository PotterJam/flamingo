defmodule FlamingoWeb.SpellslingersPlayback do
  @moduledoc """
  What one page's HUD and chronicle show while its arena plays the server's timelines
  (see `Flamingo.GameModes.Spellslingers.Timeline`).

  A snapshot already holds the board as an action left it, but the arena is still
  animating that action, so health and chronicle lines from a new timeline wait: each
  shows at its event's time, counted from when the page's arena says it began playing
  the timeline (`start/2`). Until then the HUD holds the health it showed before.

  Nothing here sends or schedules anything. Each function returns the timers the page
  should set, as `{delay in ms, moment}` pairs, and the page hands each moment back to
  `moment/3` when it fires.
  """

  # A timeline's health and lines show this long after their moment, so the HUD never
  # runs ahead of the arena's frame.
  @hud_lag_ms 100
  # How long past everything still playing a page waits for its arena to say it began
  # a timeline before playing it anyway.
  @unplayed_ms 5000

  defstruct timeline_id: nil,
            # Timelines the arena has still to finish playing, by id, each with the
            # chronicle lines it has still to show and whether it has started.
            playing: %{},
            # Health the HUD holds back, by unit: %{hp, dead}.
            held: %{},
            # The chronicle, newest first, and the number of the line handled last.
            log: [],
            log_seq: 0

  def new, do: %__MODULE__{}

  @doc "Whether every timeline taken has played out."
  def idle?(%__MODULE__{playing: playing}), do: playing == %{}

  def playing?(%__MODULE__{playing: playing}, id), do: Map.has_key?(playing, id)

  @doc "A rematch starts a fresh chronicle, with nothing left to play from the last duel."
  def rematch(playback), do: %{playback | log: [], playing: %{}, held: %{}}

  @doc """
  Takes a snapshot's `timeline` and chronicle `log`. `units` are the ones the HUD showed
  before this snapshot: health a new timeline touches holds at what they show. The page's
  first snapshot (`initial?`, a mount or a reload) shows the board as it is.
  """
  def take(playback, units, timeline, log, initial?) do
    new_lines = log |> Enum.filter(&(&1.n > playback.log_seq)) |> Enum.reverse()

    if initial? or timeline == nil or timeline.id == playback.timeline_id do
      playback = add_lines(%{playback | timeline_id: timeline && timeline.id}, new_lines)
      {playback, []}
    else
      held = hold(playback, units, timeline)
      {played, rest} = Enum.split_with(new_lines, &(&1.timeline == timeline.id))
      entry = %{timeline: timeline, lines: played, started: false}
      playing = Map.put(playback.playing, timeline.id, entry)

      # A page whose arena never says (no script, a broken hook) still catches up.
      waiting = playing |> Map.values() |> Enum.map(& &1.timeline.duration_ms) |> Enum.sum()

      # Lines from before the timeline (the cast itself) show now.
      playback = add_lines(playback, rest)

      playback = %{
        playback
        | timeline_id: timeline.id,
          playing: playing,
          held: held,
          log_seq: Enum.max([playback.log_seq | Enum.map(played, & &1.n)])
      }

      {playback, [{waiting + @unplayed_ms, {timeline.id, :unplayed}}]}
    end
  end

  @doc "The arena has begun playing timeline `id`: its events and lines are timed from now."
  def start(playback, id) do
    case playback.playing do
      %{^id => %{started: false, timeline: timeline, lines: lines} = entry} ->
        moments =
          for(
            event <- timeline.events,
            event[:id] && Map.has_key?(event, :hp),
            do: {event.ms, {:event, event}}
          ) ++
            for(line <- lines, do: {Map.get(line, :ms, 0), {:line, line}}) ++
            [{timeline.duration_ms, :done}]

        timers = for {ms, moment} <- moments, do: {ms + @hud_lag_ms, {id, moment}}
        {%{playback | playing: Map.put(playback.playing, id, %{entry | started: true})}, timers}

      _ ->
        {playback, []}
    end
  end

  @doc """
  A moment of timeline `id` has come. One for a timeline no longer playing (skipped, or
  left behind by a rematch) shows nothing.
  """
  def moment(playback, id, moment) do
    if playing?(playback, id), do: play(playback, id, moment), else: {playback, []}
  end

  # An event plays: its health shows in the HUD.
  defp play(playback, _id, {:event, %{id: unit} = event}) do
    shown = %{hp: event.hp, dead: event.kind == "ko"}
    {%{playback | held: Map.put(playback.held, unit, shown)}, []}
  end

  defp play(playback, id, {:line, line}) do
    playing = Map.update!(playback.playing, id, &%{&1 | lines: List.delete(&1.lines, line)})
    {add_lines(%{playback | playing: playing}, [line]), []}
  end

  defp play(playback, id, :unplayed), do: start(playback, id)

  # Once every timeline has played here, the HUD shows the board as it is.
  defp play(playback, id, :done) do
    playing = Map.delete(playback.playing, id)
    held = if playing == %{}, do: %{}, else: playback.held
    {%{playback | playing: playing, held: held}, []}
  end

  @doc """
  The arena showed the board as it is instead of playing timelines up to `id` (a hidden
  tab): so does the HUD, with all their lines.
  """
  def skip(playback, id) do
    {skipped, playing} = Map.split_with(playback.playing, fn {t, _} -> t <= id end)
    lines = skipped |> Map.values() |> Enum.flat_map(& &1.lines) |> Enum.sort_by(& &1.n)
    add_lines(%{playback | playing: playing, held: %{}}, lines)
  end

  @doc "Each unit as the HUD shows it: with the health its timeline has reached."
  def shown(playback, unit), do: Map.merge(unit, Map.get(playback.held, unit.id, %{}))

  # Every unit the timeline touches keeps the health it shows now until its events play.
  defp hold(playback, units, timeline) do
    shown = Map.new(units, &{&1.id, Map.take(shown(playback, &1), [:hp, :dead])})

    Enum.reduce(timeline.events, playback.held, fn event, held ->
      id = event[:id]
      if id && shown[id], do: Map.put_new(held, id, shown[id]), else: held
    end)
  end

  # The chronicle keeps a longer log here than the game's last ten lines.
  defp add_lines(playback, lines) do
    lines = Enum.reject(lines, &(&1.n <= playback.log_seq and &1.timeline == nil))
    fresh = lines |> Enum.map(&%{seq: &1.n, text: &1.text}) |> Enum.reverse()
    seq = Enum.max([playback.log_seq | Enum.map(lines, & &1.n)])
    log = (fresh ++ playback.log) |> Enum.uniq_by(& &1.seq) |> Enum.sort_by(& &1.seq, :desc)
    %{playback | log: Enum.take(log, 100), log_seq: seq}
  end
end
