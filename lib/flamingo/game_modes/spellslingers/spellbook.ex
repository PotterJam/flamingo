defmodule Flamingo.GameModes.Spellslingers.Spellbook do
  @path Path.join(__DIR__, "spellbook.exs")

  @defaults %{
    ammo: :infinite,
    unlock: 0,
    icon: nil,
    gravity: 1.0,
    wind: 1.0,
    speed: 1.0,
    radius: 0,
    damage: 0,
    knock: 0,
    # Quick spells leave the turn open, so the wizard can still walk and cast.
    quick: false,
    # Placed spells conjure where the player clicks; sky ones reach anywhere on the map.
    place: false,
    sky: false,
    # Aimless spells cast the moment they are picked and end the turn.
    aimless: false,
    # Grand spells open with a title card, a darkened sky and a letterbox.
    grand: false,
    # How far a beam reaches, in cells; nil reaches across the map.
    range: nil,
    scatter: nil,
    walk: nil,
    size: 20,
    spin: false,
    faces: false,
    heading: nil,
    school: :arcane,
    meteor: false,
    traits: [],
    recipe: nil
  }

  @order ~w(id name blurb effect color sprite icon ammo unlock quick place sky aimless grand
            school meteor size spin faces heading traits radius damage knock gravity wind speed
            range scatter walk recipe)a

  def path, do: @path
  def defaults, do: @defaults

  def read(path \\ @path) do
    {entries, _} = Code.eval_file(path)
    entries
  end

  def build(entry) do
    spell = Map.merge(@defaults, entry)

    input =
      cond do
        spell.quick or spell.aimless -> "instant"
        spell.place -> "place"
        spell.gravity == 0 -> "beam"
        true -> "charge"
      end

    Map.put(spell, :input, input)
  end

  def entry(spell) do
    spell
    |> Map.drop([:input])
    |> Map.reject(fn {key, value} -> Map.fetch(@defaults, key) == {:ok, value} end)
  end

  def encode(spells) do
    body =
      Enum.map_join(spells, ",\n", fn spell ->
        entry = entry(spell)
        keys = Enum.filter(@order, &Map.has_key?(entry, &1)) ++ (Map.keys(entry) -- @order)

        "%{" <>
          Enum.map_join(keys, ", ", fn key ->
            "#{key}: #{literal(entry[key])}"
          end) <> "}"
      end)

    formatted = IO.iodata_to_binary(Code.format_string!("[#{body}]"))

    """
    #{formatted}
    """
  end

  defp literal(%{} = map) do
    "%{" <>
      (map |> Enum.sort() |> Enum.map_join(", ", fn {k, v} -> "#{k}: #{literal(v)}" end)) <>
      "}"
  end

  defp literal(list) when is_list(list), do: "[" <> Enum.map_join(list, ", ", &literal/1) <> "]"
  defp literal(value), do: inspect(value, limit: :infinity, printable_limit: :infinity)

  def write(spells, path \\ @path), do: File.write!(path, encode(spells))
end
