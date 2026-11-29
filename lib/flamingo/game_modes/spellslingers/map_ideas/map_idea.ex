defmodule Flamingo.GameModes.Spellslingers.MapIdeas.MapIdea do
  use Ecto.Schema

  @primary_key {:id, :binary_id, autogenerate: true}
  @foreign_key_type :binary_id
  schema "map_ideas" do
    belongs_to :user, Flamingo.Accounts.User
    field :maker_name, :string
    field :name, :string
    field :backdrop, :string
    field :texture, :string
    field :palette, :string
    field :water_level, :integer
    field :spawns, {:array, :integer}, default: []
    field :crates, {:array, :integer}, default: []
    field :land, :binary
    field :enabled, :boolean, default: false

    timestamps(type: :utc_datetime)
  end
end
