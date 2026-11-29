defmodule Flamingo.GameModes.Spellslingers.SpellIdeas do
  import Ecto.Query

  alias Flamingo.Accounts.Scope
  alias Flamingo.GameModes.Spellslingers.{Catalog, Sandbox, Spellbook}
  alias Flamingo.Repo
  alias Flamingo.GameModes.Spellslingers.SpellIdeas.SpellIdea

  @max_per_player 10

  def max_per_player, do: @max_per_player

  def spell_id(%SpellIdea{id: id}), do: "idea_" <> String.replace(id, "-", "")

  def get(id) do
    case Ecto.UUID.cast(id) do
      {:ok, uuid} -> Repo.get(SpellIdea, uuid)
      :error -> nil
    end
  end

  def get_by_spell_id("idea_" <> hex) when byte_size(hex) == 32 do
    <<a::binary-8, b::binary-4, c::binary-4, d::binary-4, e::binary-12>> = hex
    get("#{a}-#{b}-#{c}-#{d}-#{e}")
  end

  def get_by_spell_id(_id), do: nil

  def list_own(%Scope{user: user}) do
    Repo.all(from i in SpellIdea, where: i.user_id == ^user.id, order_by: [desc: i.inserted_at])
  end

  def list_all do
    Repo.all(from i in SpellIdea, order_by: [asc: i.enabled, desc: i.updated_at])
  end

  def spell(%SpellIdea{} = idea) do
    idea.spell
    |> :erlang.binary_to_term([:safe])
    |> Map.put(:id, spell_id(idea))
    |> Spellbook.build()
  end

  def submit(%Scope{user: user}, spell, idea \\ nil) do
    cond do
      idea && idea.user_id != user.id ->
        {:error, :not_yours}

      is_nil(idea) and
          Repo.aggregate(where(SpellIdea, user_id: ^user.id), :count) >= @max_per_player ->
        {:error, :too_many}

      true ->
        with :ok <- playable(spell) do
          attrs = attrs(spell) |> Map.merge(%{enabled: false, maker_name: maker(user)})

          (idea || %SpellIdea{user_id: user.id})
          |> SpellIdea.changeset(attrs)
          |> Repo.insert_or_update()
          |> published()
        end
    end
  end

  def revise(%SpellIdea{} = idea, spell) do
    with :ok <- playable(spell) do
      idea |> SpellIdea.changeset(attrs(spell)) |> Repo.update() |> published()
    end
  end

  def set_enabled(%SpellIdea{} = idea, enabled?) when is_boolean(enabled?),
    do: idea |> SpellIdea.changeset(%{enabled: enabled?}) |> Repo.update() |> published()

  def reject(%SpellIdea{} = idea), do: idea |> Repo.delete() |> published()

  def publish do
    from(i in SpellIdea, where: i.enabled, order_by: i.name)
    |> Repo.all()
    |> Enum.map(&community_spell/1)
    |> Catalog.put_community()
  end

  def community_spell(idea), do: %{spell(idea) | name: "#{idea.name} by #{idea.maker_name}"}

  defp published({:ok, idea}) do
    publish()
    {:ok, idea}
  end

  defp published(error), do: error

  defp attrs(spell),
    do: %{
      name: spell.name,
      spell: :erlang.term_to_binary(Map.delete(Spellbook.entry(spell), :id))
    }

  defp maker(user), do: user.player_name || "A player"

  defp playable(spell) do
    arena = Sandbox.new("isles", 1)
    dummy = Enum.find(Map.values(arena.units), &(&1.id != Sandbox.you()))

    target = if spell.place, do: {dummy.x * 1.0, dummy.y - 2.0}
    Sandbox.cast(arena, %{spell | id: "idea_check"}, 60, 70, target)
    :ok
  rescue
    _ -> {:error, :broken}
  end
end
