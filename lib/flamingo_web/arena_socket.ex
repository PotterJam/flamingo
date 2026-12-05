defmodule FlamingoWeb.ArenaSocket do
  use Phoenix.Socket

  channel "arena:*", FlamingoWeb.ArenaChannel

  def connect(_params, socket, _connect_info), do: {:ok, socket}
  def id(_socket), do: nil
end
