defmodule Flamingo.GameModes.Spellslingers.SpellIdeas.SpellIdea do
  use Ecto.Schema
  import Ecto.Changeset

  @primary_key {:id, :binary_id, autogenerate: true}
  @foreign_key_type :binary_id
  schema "spell_ideas" do
    belongs_to :user, Flamingo.Accounts.User
    field :maker_name, :string
    field :name, :string
    field :spell, :binary
    field :enabled, :boolean, default: false

    timestamps(type: :utc_datetime)
  end

  def changeset(idea, attrs) do
    idea
    |> cast(attrs, [:maker_name, :name, :spell, :enabled])
    |> validate_required([:maker_name, :name, :spell])
    |> validate_length(:name, max: 60)
  end
end
