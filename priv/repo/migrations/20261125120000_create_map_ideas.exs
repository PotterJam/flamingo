defmodule Flamingo.Repo.Migrations.CreateMapIdeas do
  use Ecto.Migration

  def change do
    create table(:map_ideas, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :user_id, references(:users, type: :binary_id, on_delete: :nilify_all)
      add :maker_name, :string, null: false
      add :name, :string, null: false
      add :backdrop, :string, null: false
      add :texture, :string, null: false
      add :palette, :string, null: false
      add :water_level, :integer, null: false
      add :spawns, {:array, :integer}, null: false, default: []
      add :crates, {:array, :integer}, null: false, default: []
      add :land, :binary, null: false
      add :enabled, :boolean, null: false, default: false

      timestamps(type: :utc_datetime)
    end

    create index(:map_ideas, [:user_id])
    create index(:map_ideas, [:enabled])
  end
end
