defmodule Flamingo.GameModes.Horse.Rules do
  def tick_rate, do: 30

  def world(level), do: Map.put(level, :tick_rate, tick_rate())

  def spawn(i, level) do
    start = level.spawn

    %{
      x: start.x + 8 + rem(i, 4) * 36 + div(i, 4) * 12,
      y: start.y,
      vx: 0,
      vy: 0,
      grounded: true,
      surface: :base,
      coyote: 0,
      buffer: 0,
      lock: 0,
      boosted: false
    }
  end

  def step(p, control, everything, width) do
    {fields, solids} = Enum.split_with(everything, &(&1.kind in [:ball, :ladder, :tube]))
    {ledges, solids} = Enum.split_with(solids, &(&1.kind == :catwalk))

    p =
      case Enum.find(fields, &(&1.kind == :ball and touches?(p, &1))) do
        nil ->
          p

        ball ->
          %{p | vx: ball.dir * 14, vy: -12, lock: 8, grounded: false, coyote: 0, boosted: true}
      end

    p =
      Enum.find_value(fields, p, fn s ->
        out = if s.kind == :tube, do: pipe(p, s)

        if out && out.x in 0..(width - 24) && out.y >= 0 &&
             not Enum.any?(solids, &touches?(out, &1)),
           do: out
      end)

    body = control == :body
    input = if body, do: %{x: 0, jump: true, jump_pressed: false}, else: control

    buffer =
      cond do
        body -> 0
        input.jump_pressed -> 3
        true -> p.buffer
      end

    wall = wall(p, solids)
    kick = buffer > 0 and not p.grounded and p.coyote == 0 and wall != 0
    jump = buffer > 0 and (p.grounded or p.coyote > 0 or kick)
    lift = Enum.any?(solids, &(&1.kind == :vent and across?(p, &1) and (&1.y - p.y) in 32..128))

    climb =
      not body and input.jump and Enum.any?(fields, &(&1.kind == :ladder and touches?(p, &1)))

    boost = lift or (p.boosted and p.vy < 0 and not jump)

    vx =
      cond do
        body and p.grounded and p.surface == :glue ->
          0

        body and p.grounded and p.surface != :ice ->
          p.vx - clamp(p.vx, -2, 2)

        body ->
          p.vx

        kick ->
          -wall * 12

        p.lock > 0 ->
          p.vx

        p.surface == :ice and input.x == 0 ->
          p.vx

        true ->
          accel =
            cond do
              p.surface == :ice -> 1
              p.grounded -> 12
              true -> 5
            end

          top = if p.surface == :glue, do: 4, else: 12
          p.vx + clamp(input.x * top - p.vx, -accel, accel)
      end

    vy =
      cond do
        lift -> -18
        jump and p.surface == :glue -> -13
        jump -> -22
        p.vy < 0 and not input.jump and not boost -> max(-6, p.vy + 2)
        p.vy < 0 -> p.vy + 2
        wall != 0 and input.x == wall -> min(4, p.vy + 3)
        true -> min(24, p.vy + 3)
      end

    vy = if climb, do: min(vy, -8), else: vy

    wind =
      for %{kind: :fan} = f <- solids, touches?(p, stream(f)), reduce: 0 do
        sum -> sum + f.dir * 6
      end

    dx = vx + wind + if(p.surface == :belt, do: 5, else: 0)
    x = clamp(p.x + dx, 0, width - 24)

    x =
      Enum.reduce(solids, x, fn s, x ->
        if touches?(%{p | x: x}, s) and not touches?(p, s),
          do: if(dx > 0, do: s.x - 24, else: s.x + s.w),
          else: x
      end)

    at = %{
      p
      | x: x,
        y: max(0, p.y + vy),
        vx: if(body and x != p.x + dx, do: 0, else: vx),
        vy: if(p.y + vy < 0, do: 0, else: vy),
        grounded: false,
        surface: nil,
        boosted: boost,
        lock: if(kick, do: 3, else: max(0, p.lock - 1)),
        buffer: if(jump, do: 0, else: max(0, buffer - 1)),
        coyote:
          cond do
            jump -> 0
            p.grounded -> 3
            true -> max(0, p.coyote - 1)
          end
    }

    floors = solids ++ Enum.filter(ledges, &(p.y + 32 <= &1.y))

    entered =
      Enum.find(floors, fn s ->
        touches?(at, s) and if(vy < 0, do: s.y + s.h <= p.y + 16, else: s.y >= p.y + 16)
      end)

    case entered do
      nil ->
        if body and p.surface == :belt, do: %{at | vx: x - p.x}, else: at

      s when vy < 0 ->
        edge = if x < s.x, do: s.x - 24, else: s.x + s.w
        corrected = %{at | x: edge}

        if abs(edge - x) <= 4 and edge in 0..(width - 24) and
             not Enum.any?(solids, &touches?(corrected, &1)),
           do: corrected,
           else: %{at | y: s.y + s.h, vy: 0}

      %{kind: :spring} = s ->
        %{at | y: s.y - 32, vy: -32, boosted: true, buffer: 0, coyote: 0}

      %{kind: :rubber} = s when vy >= 9 ->
        bounce = if buffer > 0, do: min(28, vy + 9), else: div(vy * 3, 4)
        %{at | y: s.y - 32, vy: -bounce, boosted: true, buffer: 0, coyote: 0}

      s ->
        %{at | y: s.y - 32, vy: 0, grounded: true, surface: s.kind, coyote: 0, buffer: buffer}
    end
  end

  defp wall(p, solids) do
    Enum.find_value(solids, 0, fn s ->
      cond do
        p.y >= s.y + s.h or p.y + 32 <= s.y -> nil
        p.x + 24 == s.x -> 1
        p.x == s.x + s.w -> -1
        true -> nil
      end
    end)
  end

  defp pipe(p, s) do
    up = s.h > s.w
    near = %{x: s.x, y: s.y, w: 32, h: 32}
    far = %{x: s.x + s.w - 32, y: s.y + s.h - 32, w: 32, h: 32}
    out = %{p | grounded: false, coyote: 0}

    cond do
      up and touches?(p, far) -> %{out | x: s.x + 4, y: s.y - 32, vy: -18, boosted: true}
      up and touches?(p, near) -> %{out | x: s.x + 4, y: s.y + s.h, vy: 6}
      up -> nil
      touches?(p, near) -> %{out | x: s.x + s.w, y: s.y, vx: 12, vy: 0, lock: 4}
      touches?(p, far) -> %{out | x: s.x - 24, y: s.y, vx: -12, vy: 0, lock: 4}
      true -> nil
    end
  end

  def stream(f), do: %{x: if(f.dir > 0, do: f.x + 32, else: f.x - 128), y: f.y, w: 128, h: 32}

  defp across?(p, s), do: p.x < s.x + s.w and p.x + 24 > s.x
  defp touches?(p, s), do: across?(p, s) and p.y < s.y + s.h and p.y + 32 > s.y
  defp clamp(n, low, high), do: max(low, min(n, high))
end
