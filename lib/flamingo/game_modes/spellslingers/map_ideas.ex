defmodule Flamingo.GameModes.Spellslingers.MapIdeas do
  import Ecto.Query

  alias Flamingo.Accounts.Scope
  alias Flamingo.GameModes.Spellslingers.Maps
  alias Flamingo.GameModes.Spellslingers.MapIdeas.MapIdea
  alias Flamingo.Repo

  @max_per_player 10
  @prefix "idea_"

  def max_per_player, do: @max_per_player

  def arena_id(%MapIdea{id: id}), do: @prefix <> String.replace(id, "-", "")

  def get_by_arena_id(@prefix <> hex) when byte_size(hex) == 32 do
    <<a::binary-8, b::binary-4, c::binary-4, d::binary-4, e::binary-12>> = hex

    case Ecto.UUID.cast("#{a}-#{b}-#{c}-#{d}-#{e}") do
      {:ok, id} -> Repo.get(MapIdea, id)
      :error -> nil
    end
  end

  def get_by_arena_id(_), do: nil

  def list_own(%Scope{user: user}),
    do: Repo.all(from i in MapIdea, where: i.user_id == ^user.id, order_by: [desc: i.updated_at])

  def list_all, do: Repo.all(from i in MapIdea, order_by: [asc: i.enabled, desc: i.updated_at])

  def submit(%Scope{user: user}, map, idea \\ nil) do
    cond do
      idea && idea.user_id != user.id ->
        {:error, :not_yours}

      is_nil(idea) and count_own(user) >= @max_per_player ->
        {:error, :too_many}

      true ->
        attrs =
          Map.merge(fields(map), %{enabled: false, maker_name: user.player_name || "A player"})

        result =
          if idea,
            do: idea |> Ecto.Changeset.change(attrs) |> Repo.update(),
            else: Repo.insert(struct(MapIdea, Map.put(attrs, :user_id, user.id)))

        if match?({:ok, _}, result), do: publish()
        result
    end
  end

  def revise(idea, map) do
    with {:ok, idea} <- idea |> Ecto.Changeset.change(fields(map)) |> Repo.update() do
      publish()
      {:ok, idea}
    end
  end

  def set_enabled(idea, enabled) do
    with {:ok, idea} <- idea |> Ecto.Changeset.change(enabled: enabled) |> Repo.update() do
      publish()
      {:ok, idea}
    end
  end

  def reject(idea) do
    with {:ok, idea} <- Repo.delete(idea) do
      publish()
      {:ok, idea}
    end
  end

  def to_map(%MapIdea{} = idea) do
    %{
      id: arena_id(idea),
      name: "#{idea.name} by #{idea.maker_name}",
      terrain: unpack(idea.land),
      water_level: idea.water_level,
      spawns: pairs(idea.spawns),
      crates: pairs(idea.crates),
      look: %{backdrop: idea.backdrop, texture: idea.texture, palette: idea.palette}
    }
  end

  def publish do
    Repo.all(from i in MapIdea, where: i.enabled, order_by: i.name)
    |> Enum.map(&to_map/1)
    |> Maps.put_ideas()
  end

  defp count_own(user),
    do: Repo.aggregate(from(i in MapIdea, where: i.user_id == ^user.id), :count)

  defp fields(map) do
    %{
      name: map.name,
      backdrop: map.look.backdrop,
      texture: map.look.texture,
      palette: map.look.palette,
      water_level: map.water_level,
      spawns: flat(map.spawns),
      crates: flat(map.crates),
      land: pack(map.terrain)
    }
  end

  defp flat(points), do: Enum.flat_map(points, &Tuple.to_list/1)
  defp pairs(list), do: list |> Enum.chunk_every(2) |> Enum.map(&List.to_tuple/1)

  defp pack(terrain), do: :zlib.gzip(for(<<cell <- terrain>>, into: <<>>, do: <<cell::1>>))
  defp unpack(land), do: for(<<bit::1 <- :zlib.gunzip(land)>>, into: <<>>, do: <<bit>>)
end
