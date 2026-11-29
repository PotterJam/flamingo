defmodule Flamingo.Application do
  # See https://hexdocs.pm/elixir/Application.html
  # for more information on OTP Applications
  @moduledoc false

  use Application

  require Logger

  @impl true
  def start(_type, _args) do
    children = [
      FlamingoWeb.Telemetry,
      Flamingo.Repo,
      {DNSCluster, query: Application.get_env(:flamingo, :dns_cluster_query) || :ignore},
      {Phoenix.PubSub, name: Flamingo.PubSub},
      {Registry, keys: :unique, name: Flamingo.SavedLobbyRegistry},
      {Task.Supervisor, name: Flamingo.TaskSupervisor},
      {Flamingo.RoomSupervisor, []},
      FlamingoWeb.Endpoint
    ]

    # See https://hexdocs.pm/elixir/Supervisor.html
    # for other strategies and supported options
    opts = [strategy: :one_for_one, name: Flamingo.Supervisor]

    with {:ok, pid} <- Supervisor.start_link(children, opts) do
      load_spell_ideas()
      load_map_ideas()
      {:ok, pid}
    end
  end

  defp load_spell_ideas do
    Flamingo.GameModes.Spellslingers.SpellIdeas.publish()
  rescue
    error -> Logger.warning("Couldn't load spell ideas: #{Exception.message(error)}")
  end

  defp load_map_ideas do
    Flamingo.GameModes.Spellslingers.MapIdeas.publish()
  rescue
    error -> Logger.warning("Couldn't load map ideas: #{Exception.message(error)}")
  end

  # Tell Phoenix to update the endpoint configuration
  # whenever the application is updated.
  @impl true
  def config_change(changed, _new, removed) do
    FlamingoWeb.Endpoint.config_change(changed, removed)
    :ok
  end
end
