defmodule FlamingoWeb.GameModes.Chameleon do
  @moduledoc "Settings fields the two camouflage modes, Diorama and Hide & Seek, share."
  use FlamingoWeb, :html

  alias Flamingo.GameModes.Chameleon, as: Engine

  attr :form, Phoenix.HTML.Form, required: true

  def fields(assigns) do
    ~H"""
    <div class="mb-4 space-y-1">
      <.input
        field={@form[:pace]}
        type="select"
        label="Pace"
        options={[
          {"Quick (45s hide, 60s seek)", "quick"},
          {"Standard (75s hide, 90s seek)", "standard"},
          {"Relaxed (90s hide, 120s seek)", "relaxed"}
        ]}
        value={parse(@form.params).pace}
        id="chameleon-pace-select"
      />
    </div>
    <div class="mb-4 space-y-1">
      <.input
        field={@form[:ai_flamingos]}
        type="select"
        label="AI flamingos"
        options={[{"None", "0"} | Enum.map(1..Engine.max_bots(), &{"#{&1}", "#{&1}"})]}
        value={parse(@form.params).bots}
        id="chameleon-bots-select"
      />
    </div>
    """
  end

  def parse(params) do
    pace = if params["pace"] in Engine.paces(), do: params["pace"], else: "standard"

    bots =
      case Integer.parse(to_string(params["ai_flamingos"] || "2")) do
        {n, ""} when n in 0..5 -> n
        _ -> 2
      end

    %{pace: pace, bots: bots}
  end
end
