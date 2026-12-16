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

  def size(players) when players <= 4, do: :small
  def size(players) when players <= 8, do: :medium
  def size(_players), do: :large

  def get(id, size) do
    Map.merge(
      %{
        id: id,
        size: size,
        time: %{small: 600, medium: 750, large: 900}[size],
        levers: [],
        train: nil,
        mulcher: nil,
        bridges: [],
        landings: [],
        balls: []
      },
      layout(id, size)
    )
  end

  defp layout(:station, :small),
    do: %{
      width: 1088,
      height: 512,
      bases: [
        base(0, 384, 256, 128, :platform),
        base(256, 496, 832, 16, :track),
        base(800, 288, 288, 32, :platform)
      ],
      spawn: %{x: 40, y: 352},
      finish: %{x: 928, y: 192, w: 96, h: 96},
      build: %{x: 256, y: 32, w: 544, h: 432},
      pit: 512,
      coin: %{x: 516, ys: [256, 224, 192, 160, 128, 96, 288, 320]},
      train: %{y: 432, every: 240}
    }

  defp layout(:station, :medium),
    do: %{
      width: 1600,
      height: 704,
      bases: [
        base(0, 544, 288, 160, :platform),
        base(288, 688, 1312, 16, :track),
        base(672, 448, 256, 32, :girder),
        base(1344, 352, 256, 32, :platform)
      ],
      spawn: %{x: 40, y: 512},
      finish: %{x: 1472, y: 256, w: 96, h: 96},
      build: %{x: 288, y: 64, w: 1056, h: 592},
      pit: 704,
      coin: %{x: 788, ys: [224, 192, 160, 128, 256, 288, 320, 352]},
      train: %{y: 624, every: 280}
    }

  defp layout(:station, :large),
    do: %{
      width: 2240,
      height: 960,
      bases: [
        base(0, 800, 320, 160, :platform),
        base(320, 944, 1920, 16, :track),
        base(704, 672, 256, 32, :girder),
        base(1312, 544, 256, 32, :girder),
        base(1920, 448, 320, 32, :platform)
      ],
      spawn: %{x: 48, y: 768},
      finish: %{x: 2080, y: 352, w: 96, h: 96},
      build: %{x: 320, y: 96, w: 1600, h: 816},
      pit: 960,
      coin: %{x: 1428, ys: [352, 320, 288, 256, 224, 192, 384, 416]},
      train: %{y: 880, every: 320}
    }

  defp layout(:tower, :small),
    do: %{
      width: 1088,
      height: 512,
      bases: [
        base(256, 0, 32, 512, :wall),
        base(800, 0, 32, 512, :wall),
        base(288, 480, 512, 32, :floor),
        base(288, 384, 96, 32, :ledge),
        base(480, 288, 96, 32, :ledge),
        base(672, 192, 96, 32, :ledge),
        base(288, 96, 128, 32, :roof)
      ],
      spawn: %{x: 300, y: 448},
      finish: %{x: 288, y: 32, w: 128, h: 64},
      build: %{x: 288, y: 32, w: 512, h: 448},
      pit: 512,
      coin: %{x: 708, ys: [128, 96, 64, 352, 416]},
      mulcher: %{x: 288, w: 512}
    }

  defp layout(:tower, :medium),
    do: %{
      width: 1600,
      height: 704,
      bases: [
        base(352, 0, 32, 704, :wall),
        base(1216, 0, 32, 704, :wall),
        base(384, 672, 832, 32, :floor),
        base(384, 576, 128, 32, :ledge),
        base(608, 480, 96, 32, :ledge),
        base(832, 384, 96, 32, :ledge),
        base(1056, 288, 160, 32, :ledge),
        base(384, 128, 160, 32, :roof)
      ],
      spawn: %{x: 400, y: 640},
      finish: %{x: 384, y: 64, w: 160, h: 64},
      build: %{x: 384, y: 32, w: 832, h: 640},
      pit: 704,
      coin: %{x: 788, ys: [192, 160, 224, 256]},
      mulcher: %{x: 384, w: 832}
    }

  defp layout(:tower, :large),
    do: %{
      width: 2240,
      height: 960,
      bases: [
        base(512, 0, 32, 960, :wall),
        base(1696, 0, 32, 960, :wall),
        base(544, 928, 1152, 32, :floor),
        base(544, 832, 128, 32, :ledge),
        base(768, 736, 96, 32, :ledge),
        base(992, 640, 96, 32, :ledge),
        base(1472, 576, 224, 32, :ledge),
        base(1056, 384, 160, 32, :ledge),
        base(544, 192, 192, 32, :roof)
      ],
      spawn: %{x: 560, y: 896},
      finish: %{x: 544, y: 128, w: 192, h: 64},
      build: %{x: 544, y: 32, w: 1152, h: 896},
      pit: 960,
      coin: %{x: 1124, ys: [256, 224, 288, 320]},
      mulcher: %{x: 544, w: 1152}
    }

  defp layout(:canal, :small),
    do: %{
      width: 1088,
      height: 512,
      bases: [
        base(0, 416, 192, 96, :boat),
        base(192, 320, 64, 32, :step),
        base(288, 224, 128, 32, :steel),
        base(256, 384, 160, 32, :wood),
        base(736, 224, 96, 32, :steel),
        base(736, 384, 96, 32, :wood),
        base(832, 192, 256, 320, :bank)
      ],
      spawn: %{x: 24, y: 384},
      finish: %{x: 928, y: 128, w: 96, h: 64},
      build: %{x: 192, y: 32, w: 640, h: 416},
      pit: 464,
      coin: %{x: 564, ys: [160, 128, 320, 288]},
      levers: [%{x: 768, y: 352, w: 32, h: 32}],
      bridges: [%{x: 416, w: 320, a: 384, b: 224}]
    }

  defp layout(:canal, :medium),
    do: %{
      width: 1984,
      height: 704,
      bases: [
        base(0, 576, 256, 128, :boat),
        base(256, 480, 64, 32, :step),
        base(352, 384, 128, 32, :steel),
        base(320, 544, 160, 32, :wood),
        base(800, 384, 192, 32, :steel),
        base(800, 544, 192, 32, :wood),
        base(1312, 384, 64, 32, :steel),
        base(1312, 544, 64, 32, :wood),
        base(1760, 352, 224, 352, :bank)
      ],
      spawn: %{x: 30, y: 544},
      finish: %{x: 1856, y: 288, w: 96, h: 64},
      build: %{x: 256, y: 32, w: 1504, h: 608},
      pit: 656,
      coin: %{x: 1556, ys: [288, 256, 224, 448]},
      levers: [%{x: 832, y: 512, w: 32, h: 32}, %{x: 1328, y: 512, w: 32, h: 32}],
      bridges: [%{x: 480, w: 320, a: 544, b: 384}, %{x: 992, w: 320, a: 384, b: 544}]
    }

  defp layout(:canal, :large),
    do: %{
      width: 2240,
      height: 960,
      bases: [
        base(0, 832, 288, 128, :boat),
        base(288, 736, 64, 32, :step),
        base(384, 640, 128, 32, :steel),
        base(352, 800, 160, 32, :wood),
        base(832, 640, 192, 32, :steel),
        base(832, 800, 192, 32, :wood),
        base(1344, 640, 192, 32, :steel),
        base(1344, 800, 192, 32, :wood),
        base(1856, 640, 128, 32, :steel),
        base(1856, 800, 128, 32, :wood),
        base(1984, 608, 256, 352, :bank)
      ],
      spawn: %{x: 40, y: 800},
      finish: %{x: 2080, y: 544, w: 96, h: 64},
      build: %{x: 288, y: 96, w: 1696, h: 800},
      pit: 912,
      coin: %{x: 1172, ys: [544, 512, 480, 448]},
      levers: [
        %{x: 864, y: 768, w: 32, h: 32},
        %{x: 1376, y: 768, w: 32, h: 32},
        %{x: 1888, y: 768, w: 32, h: 32}
      ],
      bridges: [
        %{x: 512, w: 320, a: 800, b: 640},
        %{x: 1024, w: 320, a: 640, b: 800},
        %{x: 1536, w: 320, a: 800, b: 640}
      ]
    }

  defp layout(:demolition, :small),
    do: %{
      width: 1088,
      height: 512,
      bases: [
        base(0, 160, 288, 32, :floor),
        base(672, 384, 224, 32, :roof),
        base(896, 448, 192, 32, :skip)
      ],
      spawn: %{x: 40, y: 128},
      finish: %{x: 944, y: 384, w: 96, h: 64},
      build: %{x: 288, y: 32, w: 608, h: 384},
      pit: 512,
      coin: %{x: 468, ys: [224, 192, 160, 128, 96]},
      landings: [%{x: 288, y: 288, w: 384, at: 180}],
      balls: [%{x: 690, y: 28, length: 190, period: 90, swing: 0.9}]
    }

  defp layout(:demolition, :medium),
    do: %{
      width: 1792,
      height: 704,
      bases: [
        base(0, 192, 320, 32, :floor),
        base(1600, 576, 64, 32, :roof),
        base(1664, 640, 128, 32, :skip)
      ],
      spawn: %{x: 40, y: 160},
      finish: %{x: 1680, y: 576, w: 96, h: 64},
      build: %{x: 320, y: 32, w: 1280, h: 576},
      pit: 704,
      coin: %{x: 820, ys: [256, 224, 192, 160]},
      landings: [
        %{x: 320, y: 320, w: 320, at: 180},
        %{x: 1024, y: 448, w: 192, at: 300}
      ],
      balls: [
        %{x: 832, y: 28, length: 300, period: 100, swing: 0.7},
        %{x: 1408, y: 28, length: 420, period: 80, swing: 0.5}
      ]
    }

  defp layout(:demolition, :large),
    do: %{
      width: 2432,
      height: 960,
      bases: [
        base(0, 224, 352, 32, :floor),
        base(2176, 736, 96, 32, :roof),
        base(2272, 800, 160, 32, :skip)
      ],
      spawn: %{x: 48, y: 192},
      finish: %{x: 2304, y: 736, w: 96, h: 64},
      build: %{x: 352, y: 32, w: 1824, h: 800},
      pit: 960,
      coin: %{x: 1396, ys: [416, 384, 352, 320]},
      landings: [
        %{x: 352, y: 352, w: 288, at: 150},
        %{x: 1024, y: 480, w: 192, at: 270},
        %{x: 1600, y: 608, w: 192, at: 390}
      ],
      balls: [
        %{x: 832, y: 28, length: 330, period: 90, swing: 0.7},
        %{x: 1408, y: 28, length: 450, period: 110, swing: 0.5},
        %{x: 1984, y: 28, length: 580, period: 100, swing: 0.4}
      ]
    }

  def solids(level, t, fired) do
    for(b <- level.bridges, do: %{kind: :bridge, x: b.x, y: bridge(b, t, fired), w: b.w, h: 32}) ++
      for(l <- level.landings, t < l.at, do: %{kind: :landing, x: l.x, y: l.y, w: l.w, h: 32}) ++
      for(b <- level.balls, do: ball(b.x, b.y, b.length, b.period, b.swing, t))
  end

  def bridge(b, t, fired) do
    {from, to} = if rem(Map.get(fired, "flips", 0), 2) == 1, do: {b.a, b.b}, else: {b.b, b.a}

    case fired["bridge"] do
      nil -> b.a
      f -> from + div((to - from) * min(24, max(0, t - f)), 24)
    end
  end

  def mulcher(level, t, fired) do
    panic =
      case fired["panic"] do
        nil -> 0
        f -> min(64, max(0, t - f) * 8)
      end

    level.height - div(max(0, t - 60) * 6, 5) - panic
  end

  def train(%{train: %{y: y, every: every}, width: width}, t) do
    x = -260 + (rem(t, every) - 150) * 16
    if x >= -260 and x < width, do: %{x: x, y: y, w: 250, h: 64}
  end

  def train(_, _), do: nil

  def hazard(level, hurt, t, fired) do
    train = train(level, t)

    cond do
      train && overlap?(hurt, train) -> %{kind: :train}
      level.mulcher && hurt.y + hurt.h > mulcher(level, t, fired) + 8 -> %{kind: :mulcher}
      true -> nil
    end
  end

  def shove(%{mulcher: %{}} = level, p, t, fired, _solids) do
    top = mulcher(level, t, fired)

    if p.y + 32 > top,
      do: %{p | y: top - 32, vy: min(p.vy, 0), grounded: p.vy >= 0},
      else: p
  end

  def shove(level, p, t, _fired, solids) do
    case train(level, t) do
      nil ->
        p

      train ->
        front = train.x + train.w

        blocked =
          front > level.width - 24 or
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

  defp base(x, y, w, h, look), do: %{kind: :base, x: x, y: y, w: w, h: h, look: look}
end
