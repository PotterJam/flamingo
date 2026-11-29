defmodule FlamingoWeb.GameModes.Spellslingers.Workshop.Components do
  use FlamingoWeb, :html

  @tabs [
    {:spells, "Spells", "/dev/workshop"},
    {:sprites, "Sprites", "/dev/workshop/sprites"},
    {:maps, "Maps", "/dev/workshop/maps"}
  ]

  attr :current, :atom, required: true

  def workshop_tabs(assigns) do
    assigns = assign(assigns, :tabs, @tabs)

    ~H"""
    <nav id="workshop-tabs" class="flex items-center gap-1 text-sm font-bold" aria-label="Workshop">
      <span class="mr-2 font-black">Workshop</span>
      <.link
        :for={{id, label, path} <- @tabs}
        navigate={path}
        id={"workshop-tab-#{id}"}
        aria-current={if id == @current, do: "page"}
        class={[
          "rounded-base border-2 px-2.5 py-0.5",
          if(id == @current,
            do: "border-border bg-amber-300",
            else: "border-transparent hover:border-border hover:bg-amber-100"
          )
        ]}
      >
        {label}
      </.link>
    </nav>
    """
  end
end
