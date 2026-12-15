defmodule FlamingoWeb.HorseSocket do
  use Phoenix.Socket

  channel "horse:*", FlamingoWeb.HorseChannel

  def connect(_params, socket, _connect_info), do: {:ok, socket}
  def id(_socket), do: nil
end
