defmodule Flamingo.GameModes.Horse.Level do
  @ids [:station, :tower, :canal, :demolition]

  def ids, do: @ids

  def options,
    do: [
      {"Rush Hour", "station"},
      {"Lift Shaft", "tower"},
      {"Junction", "canal"},
      {"Demolition Day", "demolition"}
    ]

  def select(name), do: Enum.find(@ids, :station, &(Atom.to_string(&1) == name))

  def get(:station),
    do: %{
      id: :station,
      bases: [base(0, 320, 224, 128), base(224, 432, 480, 16), base(704, 256, 256, 192)],
      spawn: %{x: 40, y: 288},
      finish: %{x: 816, y: 160, w: 96, h: 96},
      build: %{x: 224, y: 32, w: 480, h: 368},
      pit: 448,
      coin: %{x: 468, ys: [208, 176, 144, 112, 80, 48, 240, 272]},
      levers: []
    }

  def get(:tower),
    do: %{
      id: :tower,
      bases: [
        base(224, 0, 32, 448),
        base(704, 0, 32, 448),
        base(256, 416, 448, 32),
        base(256, 320, 96, 32),
        base(416, 240, 96, 32),
        base(576, 160, 96, 32),
        base(256, 64, 128, 32)
      ],
      spawn: %{x: 300, y: 384},
      finish: %{x: 256, y: 0, w: 128, h: 64},
      build: %{x: 256, y: 32, w: 448, h: 384},
      pit: 448,
      coin: %{x: 612, ys: [96, 64, 288, 352]},
      levers: []
    }

  def get(:canal),
    do: %{
      id: :canal,
      bases: [
        base(0, 352, 192, 96),
        base(192, 256, 64, 32),
        base(288, 160, 160, 32),
        base(256, 320, 192, 32),
        base(576, 160, 160, 32),
        base(576, 320, 160, 32),
        base(736, 224, 224, 224)
      ],
      spawn: %{x: 30, y: 320},
      finish: %{x: 832, y: 160, w: 96, h: 64},
      build: %{x: 192, y: 32, w: 544, h: 352},
      pit: 400,
      coin: %{x: 500, ys: [96, 64, 256, 224]},
      levers: [%{x: 416, y: 128, w: 32, h: 32}, %{x: 288, y: 288, w: 32, h: 32}]
    }

  def get(:demolition),
    do: %{
      id: :demolition,
      bases: [
        base(0, 128, 256, 32),
        base(608, 352, 192, 32),
        base(800, 416, 160, 32)
      ],
      spawn: %{x: 40, y: 96},
      finish: %{x: 832, y: 352, w: 96, h: 64},
      build: %{x: 256, y: 32, w: 544, h: 352},
      pit: 448,
      coin: %{x: 436, ys: [192, 160, 128, 96, 64]},
      levers: []
    }

  def solids(%{id: :canal}, t, fired),
    do: [%{kind: :bridge, x: 448, y: bridge(t, fired), w: 128, h: 32}]

  def solids(%{id: :demolition}, t, _fired) do
    landing = if t < 180, do: [%{kind: :landing, x: 256, y: 256, w: 352, h: 32}], else: []
    landing ++ [ball(620, 28, 170, 90, 0.9, t)]
  end

  def solids(_, _, _), do: []

  def bridge(t, fired) do
    flips = Map.get(fired, "flips", 0)
    {from, to} = if rem(flips, 2) == 1, do: {320, 160}, else: {160, 320}
    f = Map.get(fired, "bridge")
    if f == nil, do: 320, else: from + div((to - from) * min(24, max(0, t - f)), 24)
  end

  def mulcher(t, fired) do
    panic =
      case fired["panic"] do
        nil -> 0
        f -> min(64, max(0, t - f) * 8)
      end

    448 - div(max(0, t - 60) * 6, 5) - panic
  end

  def train(t) do
    phase = rem(t, 240)
    if phase >= 150 and phase < 230, do: %{x: -260 + (phase - 150) * 16, y: 368, w: 250, h: 64}
  end

  def hazard(%{id: :station}, hurt, t, _fired) do
    train = train(t)
    if train && overlap?(hurt, train), do: %{kind: :train}
  end

  def hazard(%{id: :tower}, hurt, t, fired) do
    if hurt.y + hurt.h > mulcher(t, fired) + 8, do: %{kind: :mulcher}
  end

  def hazard(_, _, _, _), do: nil

  def shove(%{id: :station}, p, t, _fired, solids) do
    case train(t) do
      nil ->
        p

      train ->
        front = train.x + train.w

        blocked =
          front > 936 or
            Enum.any?(solids, &(&1.kind != :ball and overlap?(box(%{p | x: front}), &1)))

        cond do
          not overlap?(box(p), train) ->
            p

          not blocked and front - p.x <= p.y + 32 - train.y ->
            %{p | x: front, vx: max(p.vx, 20), vy: min(p.vy, -12), grounded: false}

          true ->
            %{p | y: train.y - 32, vy: 0, grounded: true, surface: :base}
        end
    end
  end

  def shove(%{id: :tower}, p, t, fired, _solids) do
    top = mulcher(t, fired)

    if p.y + 32 > top,
      do: %{p | y: top - 32, vy: min(p.vy, 0), grounded: p.vy >= 0},
      else: p
  end

  def shove(_, p, _, _, _), do: p

  def sense(level, p, t, fired) do
    box = %{x: p.x, y: p.y, w: 24, h: 32}
    last = Map.get(fired, "bridge", -30)

    if t - last >= 30 and Enum.any?(level.levers, &overlap?(box, &1)),
      do: fired |> Map.put("bridge", t) |> Map.update("flips", 1, &(&1 + 1)),
      else: fired
  end

  def ball(px, py, length, period, swing, t) do
    phase = 2 * :math.pi() * rem(t, period) / period
    a = swing * :math.sin(phase)
    x = floor(px + length * :math.sin(a))
    y = floor(py + length * :math.cos(a))

    %{
      kind: :ball,
      x: x - 18,
      y: y - 18,
      w: 36,
      h: 36,
      dir: if(:math.cos(phase) >= 0, do: 1, else: -1)
    }
  end

  def overlap?(a, b),
    do: a.x < b.x + b.w and a.x + a.w > b.x and a.y < b.y + b.h and a.y + a.h > b.y

  defp box(p), do: %{x: p.x, y: p.y, w: 24, h: 32}

  defp base(x, y, w, h), do: %{kind: :base, x: x, y: y, w: w, h: h}
end
