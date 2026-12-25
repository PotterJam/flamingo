defmodule FlamingoWeb.ArenaGrenadeJig do
  use FlamingoWeb, :html

  alias Flamingo.GameModes.Arena.{Grenades, Rules}

  @controls [
    speed: {"Throw speed", 400..3000//40, :speed},
    momentum: {"Momentum", {0, 3, 0.05}, :percent},
    flight: {"Time in air", 3..40//1, :ticks},
    air: {"Air speed kept", {0.85, 1, 0.005}, :percent},
    bounce: {"Bounce", {0, 1, 0.02}, :percent},
    body: {"Player bounce", {0, 1, 0.02}, :percent},
    slide: {"Slide", {0.5, 0.98, 0.02}, :percent},
    fuse: {"Fuse", 10..90//1, :ticks},
    rest: {"Fuse at rest", 1..60//1, :ticks}
  ]

  def start,
    do: %{
      speed: 1960,
      momentum: 1,
      flight: 10,
      air: 0.9,
      bounce: 0.84,
      body: 0.3,
      slide: 0.8,
      fuse: 34,
      rest: 10
    }

  def parse(params) do
    for {key, _} <- @controls, into: %{}, do: {key, Jason.decode!(params[to_string(key)])}
  end

  def panel(assigns) do
    tuned = assigns.jig.tuned
    defaults = Grenades.tuning()

    rows =
      for {key, {label, range, unit}} <- @controls do
        {min, max, step} = bounds(range)

        %{
          key: key,
          label: label,
          min: min,
          max: max,
          step: step,
          tuned: display(tuned[key], unit),
          default: display(defaults[key], unit)
        }
      end

    results = Enum.zip(results(tuned), results(defaults))

    form =
      tuned |> Map.new(fn {key, value} -> {to_string(key), value} end) |> to_form(as: :tuning)

    assigns = assign(assigns, rows: rows, results: results, form: form, copy: copy(tuned))

    ~H"""
    <aside
      id="arena-jig"
      aria-label="Grenade tuning"
      data-using={@jig.using}
      phx-window-keyup="swap"
      phx-key="t"
    >
      <.clipboard_handler />
      <.form for={@form} id="arena-jig-form" phx-change="tune">
        <div class="arena-jig-row">
          <strong>Grenade</strong>
          <button
            :for={{using, label} <- [tuned: "Tuned", default: "Default"]}
            id={"arena-jig-#{using}"}
            type="button"
            phx-click="use"
            phx-value-using={using}
            aria-pressed={to_string(@jig.using == using)}
          >
            {label}
          </button>
        </div>
        <div :for={row <- @rows} class="arena-jig-row">
          <label for={@form[row.key].id}>{row.label}</label>
          <.input field={@form[row.key]} type="range" min={row.min} max={row.max} step={row.step} />
          <output for={@form[row.key].id}>{row.tuned}</output>
          <span>{row.default}</span>
        </div>
        <div :for={{{label, tuned}, {_, default}} <- @results} class="arena-jig-row arena-jig-result">
          <b>{label}</b>
          <output>{tuned}</output>
          <span>{default}</span>
        </div>
      </.form>
      <div class="arena-jig-actions">
        <button id="arena-jig-swap" class="arena-test-action" phx-click="swap">T Swap</button>
        <button
          id="arena-jig-copy"
          class="arena-test-action"
          phx-click={
            JS.dispatch("phx:copy", detail: %{text: @copy})
            |> JS.transition("arena-jig-copied", time: 1200)
          }
        >
          <span>Copy tuned</span>
        </button>
        <button id="arena-jig-reset" class="arena-test-action" phx-click="reset-tuning">
          Reset sliders
        </button>
        <button id="arena-jig-room" class="arena-test-action" phx-click="reset-room">
          Reset room
        </button>
      </div>
    </aside>
    """
  end

  defp bounds({min, max, step}), do: {min, max, step}
  defp bounds(min..max//step), do: {min, max, step}

  defp display(nil, _unit), do: "None"
  defp display(value, :speed), do: "#{value} px/s"
  defp display(value, :percent), do: "#{Float.round(value * 100.0, 1)}%"
  defp display(value, :ticks), do: seconds(value)

  defp seconds(ticks),
    do: :erlang.float_to_binary(ticks / Rules.tick_rate(), decimals: 2) <> " s"

  defp results(tuning) do
    {standing, ticks} = toss(tuning, 0)
    {running, _} = toss(tuning, Rules.world("twilight_tower").speed / Rules.tick_rate())

    [
      {"Reach standing", tiles(standing)},
      {"Reach running", tiles(running)},
      {"Throw to blast", seconds(ticks)}
    ]
  end

  defp toss(tuning, stride) do
    player = %{x: 0, y: 0, aim: 0, seq: 0}
    fly([Grenades.launch(nil, %{player | x: -stride}, player, tuning)], 0)
  end

  defp fly(grenades, ticks) do
    case Grenades.step(grenades, []) do
      {[], [landed]} -> {landed.x, ticks + 1}
      {flying, []} -> fly(flying, ticks + 1)
    end
  end

  defp tiles(distance), do: "#{Float.round(distance / 30, 1)} tiles"

  defp copy(tuning),
    do: "%{" <> Enum.map_join(@controls, ", ", fn {key, _} -> "#{key}: #{tuning[key]}" end) <> "}"
end
