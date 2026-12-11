defmodule Flamingo.Repo.Migrations.AddGameResultPlayerScoreHistory do
  use Ecto.Migration

  def change do
    alter table(:game_result_players) do
      add :score_history, {:array, :integer}
    end
  end
end
