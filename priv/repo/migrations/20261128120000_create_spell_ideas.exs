defmodule Flamingo.Repo.Migrations.CreateSpellIdeas do
  use Ecto.Migration

  def change do
    create table(:spell_ideas, primary_key: false) do
      add :id, :binary_id, primary_key: true
      add :user_id, references(:users, type: :binary_id, on_delete: :nilify_all)
      add :maker_name, :string, null: false
      add :name, :string, null: false
      add :spell, :binary, null: false
      add :enabled, :boolean, null: false, default: false

      timestamps(type: :utc_datetime)
    end

    create index(:spell_ideas, [:user_id])
    create index(:spell_ideas, [:enabled])
  end
end
