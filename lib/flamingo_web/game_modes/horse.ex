defmodule FlamingoWeb.GameModes.Horse do
  use FlamingoWeb.GameMode

  def id, do: :horse
  def title, do: "Ultimate Flamingo Horse"

  def description,
    do: "Build a deadly course, then race your friends through it."

  def guide,
    do:
      "Everyone places a piece each round. Reach the flag to score, but if everybody makes it, nobody does."

  def art, do: ~p"/images/home/mode-horse.png"

  def theme,
    do: %{
      selected: "bg-orange-400",
      lobby: "bg-orange-100",
      game: "bg-orange-100",
      game_text: "text-orange-300",
      banner: "HORSE"
    }

  def min_players, do: 1
  def lobby_music, do: ~p"/sounds/horse/show.mp3"

  def engine, do: Flamingo.GameModes.Horse
  def live_view, do: FlamingoWeb.HorseLive
  def path(room_id, token), do: ~p"/game/#{room_id}/horse?resume_token=#{token}"

  def settings(assigns) do
    ~H"""
    <div class="mb-4">
      <.input
        field={@form[:level]}
        type="select"
        label="Level"
        options={Flamingo.GameModes.Horse.Level.options()}
        id="horse-level-select"
      />
    </div>
    """
  end

  def facts(params) do
    {:ok, %{level: level}} = parse_settings(params)
    {name, _id} = List.keyfind(Flamingo.GameModes.Horse.Level.options(), "#{level}", 1)
    [{"Level", name}]
  end

  def parse_settings(params),
    do: {:ok, %{level: Flamingo.GameModes.Horse.Level.select(params["level"])}}
end
