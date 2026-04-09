-- ═══════════════════════════════════════════
--           VYEN HUB v1.0
--      Simpan di: autoexec/ Delta
-- ═══════════════════════════════════════════

repeat task.wait() until game:IsLoaded() and game.Players.LocalPlayer

local Players = game:GetService("Players")
local TeleportService = game:GetService("TeleportService")
local RunService = game:GetService("RunService")
local lp = Players.LocalPlayer

-- ═══ CONFIG ═══
local TIMER_DURATION = 1 * 60 -- 1 menit (ganti ke 10*60 kalo udah oke)

-- ═══ GUI SETUP ═══
local gui = Instance.new("ScreenGui")
gui.Name = "VyenHub"
gui.ResetOnSpawn = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = gethui and gethui() or lp.PlayerGui

-- Main Frame
local main = Instance.new("Frame")
main.Name = "Main"
main.Size = UDim2.new(0, 320, 0, 380)
main.Position = UDim2.new(0.5, -160, 0.5, -190)
main.BackgroundColor3 = Color3.fromRGB(18, 18, 24)
main.BackgroundTransparency = 0.1
main.BorderSizePixel = 0
main.Active = true
main.Draggable = true
main.Parent = gui

Instance.new("UICorner", main).CornerRadius = UDim.new(0, 10)

-- Border stroke
local stroke = Instance.new("UIStroke", main)
stroke.Color = Color3.fromRGB(0, 200, 255)
stroke.Thickness = 1.2
stroke.Transparency = 0.5

-- ═══ TOPBAR ═══
local topbar = Instance.new("Frame")
topbar.Size = UDim2.new(1, 0, 0, 36)
topbar.BackgroundColor3 = Color3.fromRGB(12, 12, 18)
topbar.BorderSizePixel = 0
topbar.Parent = main
Instance.new("UICorner", topbar).CornerRadius = UDim.new(0, 10)

local title = Instance.new("TextLabel")
title.Text = "⚡ VYEN HUB"
title.Size = UDim2.new(1, -80, 1, 0)
title.Position = UDim2.new(0, 10, 0, 0)
title.BackgroundTransparency = 1
title.TextColor3 = Color3.fromRGB(0, 220, 255)
title.TextSize = 14
title.Font = Enum.Font.GothamBold
title.TextXAlignment = Enum.TextXAlignment.Left
title.Parent = topbar

-- Timer label di topbar
local timerLabel = Instance.new("TextLabel")
timerLabel.Text = "01:00"
timerLabel.Size = UDim2.new(0, 60, 1, 0)
timerLabel.Position = UDim2.new(1, -110, 0, 0)
timerLabel.BackgroundTransparency = 1
timerLabel.TextColor3 = Color3.fromRGB(0, 255, 120)
timerLabel.TextSize = 13
timerLabel.Font = Enum.Font.GothamBold
timerLabel.Parent = topbar

-- Close button
local closeBtn = Instance.new("TextButton")
closeBtn.Text = "✕"
closeBtn.Size = UDim2.new(0, 30, 0, 30)
closeBtn.Position = UDim2.new(1, -35, 0, 3)
closeBtn.BackgroundColor3 = Color3.fromRGB(255, 50, 80)
closeBtn.TextColor3 = Color3.fromRGB(255, 255, 255)
closeBtn.TextSize = 13
closeBtn.Font = Enum.Font.GothamBold
closeBtn.BorderSizePixel = 0
closeBtn.Parent = topbar
Instance.new("UICorner", closeBtn).CornerRadius = UDim.new(0, 6)
closeBtn.MouseButton1Click:Connect(function() gui:Destroy() end)

-- ═══ TAB BAR ═══
local tabBar = Instance.new("Frame")
tabBar.Size = UDim2.new(1, 0, 0, 32)
tabBar.Position = UDim2.new(0, 0, 0, 38)
tabBar.BackgroundColor3 = Color3.fromRGB(14, 14, 20)
tabBar.BorderSizePixel = 0
tabBar.Parent = main

local tabLayout = Instance.new("UIListLayout", tabBar)
tabLayout.FillDirection = Enum.FillDirection.Horizontal
tabLayout.SortOrder = Enum.SortOrder.LayoutOrder
tabLayout.Padding = UDim.new(0, 2)

local tabPadding = Instance.new("UIPadding", tabBar)
tabPadding.PaddingLeft = UDim.new(0, 4)
tabPadding.PaddingTop = UDim.new(0, 4)

-- ═══ CONTENT AREA ═══
local content = Instance.new("Frame")
content.Size = UDim2.new(1, 0, 1, -72)
content.Position = UDim2.new(0, 0, 0, 72)
content.BackgroundTransparency = 1
content.BorderSizePixel = 0
content.Parent = main

-- ═══ TAB SYSTEM ═══
local tabs = {}
local tabContents = {}
local activeTab = nil

local tabNames = {"Main", "Misc", "Configs"}
local tabIcons = {"⚔️", "🔧", "⚙️"}

local function createTab(name, icon, order)
    -- Tab button
    local btn = Instance.new("TextButton")
    btn.Text = icon .. " " .. name
    btn.Size = UDim2.new(0, 90, 0, 24)
    btn.BackgroundColor3 = Color3.fromRGB(25, 25, 35)
    btn.TextColor3 = Color3.fromRGB(140, 140, 160)
    btn.TextSize = 11
    btn.Font = Enum.Font.GothamBold
    btn.BorderSizePixel = 0
    btn.LayoutOrder = order
    btn.Parent = tabBar
    Instance.new("UICorner", btn).CornerRadius = UDim.new(0, 6)

    -- Tab content frame
    local frame = Instance.new("ScrollingFrame")
    frame.Size = UDim2.new(1, 0, 1, 0)
    frame.BackgroundTransparency = 1
    frame.BorderSizePixel = 0
    frame.ScrollBarThickness = 3
    frame.ScrollBarImageColor3 = Color3.fromRGB(0, 200, 255)
    frame.Visible = false
    frame.Parent = content

    local layout = Instance.new("UIListLayout", frame)
    layout.SortOrder = Enum.SortOrder.LayoutOrder
    layout.Padding = UDim.new(0, 6)

    local padding = Instance.new("UIPadding", frame)
    padding.PaddingLeft = UDim.new(0, 8)
    padding.PaddingRight = UDim.new(0, 8)
    padding.PaddingTop = UDim.new(0, 8)

    layout.Changed:Connect(function()
        frame.CanvasSize = UDim2.new(0, 0, 0, layout.AbsoluteContentSize.Y + 16)
    end)

    tabs[name] = btn
    tabContents[name] = frame

    btn.MouseButton1Click:Connect(function()
        for n, f in pairs(tabContents) do
            f.Visible = false
            tabs[n].BackgroundColor3 = Color3.fromRGB(25, 25, 35)
            tabs[n].TextColor3 = Color3.fromRGB(140, 140, 160)
        end
        frame.Visible = true
        btn.BackgroundColor3 = Color3.fromRGB(0, 150, 200)
        btn.TextColor3 = Color3.fromRGB(255, 255, 255)
        activeTab = name
    end)

    return frame
end

local mainTab    = createTab("Main",    "⚔️", 1)
local miscTab    = createTab("Misc",    "🔧", 2)
local configsTab = createTab("Configs", "⚙️", 3)

-- Aktifkan tab Main by default
tabs["Main"].BackgroundColor3 = Color3.fromRGB(0, 150, 200)
tabs["Main"].TextColor3 = Color3.fromRGB(255, 255, 255)
tabContents["Main"].Visible = true

-- ═══ CARD BUILDER ═══
local function createCard(parent, title, desc, order)
    local card = Instance.new("Frame")
    card.Size = UDim2.new(1, -4, 0, 64)
    card.BackgroundColor3 = Color3.fromRGB(22, 22, 32)
    card.BorderSizePixel = 0
    card.LayoutOrder = order
    card.Parent = parent
    Instance.new("UICorner", card).CornerRadius = UDim.new(0, 8)

    local cardStroke = Instance.new("UIStroke", card)
    cardStroke.Color = Color3.fromRGB(40, 40, 60)
    cardStroke.Thickness = 1

    local titleLbl = Instance.new("TextLabel")
    titleLbl.Text = title
    titleLbl.Size = UDim2.new(1, -50, 0, 24)
    titleLbl.Position = UDim2.new(0, 10, 0, 6)
    titleLbl.BackgroundTransparency = 1
    titleLbl.TextColor3 = Color3.fromRGB(220, 220, 255)
    titleLbl.TextSize = 12
    titleLbl.Font = Enum.Font.GothamBold
    titleLbl.TextXAlignment = Enum.TextXAlignment.Left
    titleLbl.Parent = card

    local descLbl = Instance.new("TextLabel")
    descLbl.Text = desc
    descLbl.Size = UDim2.new(1, -50, 0, 28)
    descLbl.Position = UDim2.new(0, 10, 0, 28)
    descLbl.BackgroundTransparency = 1
    descLbl.TextColor3 = Color3.fromRGB(120, 120, 150)
    descLbl.TextSize = 10
    descLbl.Font = Enum.Font.Gotham
    descLbl.TextXAlignment = Enum.TextXAlignment.Left
    descLbl.TextWrapped = true
    descLbl.Parent = card

    -- Toggle button
    local toggle = Instance.new("TextButton")
    toggle.Text = "✦"
    toggle.Size = UDim2.new(0, 36, 0, 36)
    toggle.Position = UDim2.new(1, -44, 0.5, -18)
    toggle.BackgroundColor3 = Color3.fromRGB(30, 30, 45)
    toggle.TextColor3 = Color3.fromRGB(100, 100, 130)
    toggle.TextSize = 16
    toggle.Font = Enum.Font.GothamBold
    toggle.BorderSizePixel = 0
    toggle.Parent = card
    Instance.new("UICorner", toggle).CornerRadius = UDim.new(0, 8)

    return card, toggle
end

-- ═══ MAIN TAB — KOSONG (siap diisi nanti) ═══
local mainEmpty = Instance.new("TextLabel")
mainEmpty.Text = "✦ Fitur akan ditambahkan soon"
mainEmpty.Size = UDim2.new(1, 0, 0, 40)
mainEmpty.BackgroundTransparency = 1
mainEmpty.TextColor3 = Color3.fromRGB(80, 80, 100)
mainEmpty.TextSize = 11
mainEmpty.Font = Enum.Font.Gotham
mainEmpty.LayoutOrder = 1
mainEmpty.Parent = mainTab

-- ═══ MISC TAB ═══
-- Anti AFK
local afkCard, afkToggle = createCard(miscTab, "Enable Anti-AFK", "prevents you from being kicked for being AFK", 1)
local afkEnabled = false
local afkConn = nil

afkToggle.MouseButton1Click:Connect(function()
    afkEnabled = not afkEnabled
    if afkEnabled then
        afkToggle.TextColor3 = Color3.fromRGB(0, 255, 120)
        afkToggle.BackgroundColor3 = Color3.fromRGB(0, 60, 30)
        local VR = game:GetService("VirtualInputManager")
        afkConn = RunService.Heartbeat:Connect(function()
            VR:SendKeyEvent(true, "W", false, game)
            VR:SendKeyEvent(false, "W", false, game)
        end)
        lp.Idled:Connect(function()
            lp.Character and lp.Character:FindFirstChild("Humanoid") and
            game:GetService("VirtualUser"):CaptureController()
            game:GetService("VirtualUser"):ClickButton2(Vector2.new())
        end)
    else
        afkToggle.TextColor3 = Color3.fromRGB(100, 100, 130)
        afkToggle.BackgroundColor3 = Color3.fromRGB(30, 30, 45)
        if afkConn then afkConn:Disconnect() afkConn = nil end
    end
end)

-- Rejoin
local rejoinCard, rejoinBtn = createCard(miscTab, "Rejoin", "rejoins the current server", 2)
rejoinBtn.MouseButton1Click:Connect(function()
    TeleportService:Teleport(game.PlaceId, lp)
end)

-- Server Hop
local shopCard, shopBtn = createCard(miscTab, "Server Hop", "hops to a different server", 3)
shopBtn.MouseButton1Click:Connect(function()
    local servers = {}
    local url = "https://games.roblox.com/v1/games/" .. game.PlaceId .. "/servers/Public?sortOrder=Asc&limit=100"
    local http = game:GetService("HttpService")
    local success, result = pcall(function()
        return http:JSONDecode(game:HttpGet(url))
    end)
    if success and result and result.data then
        for _, s in pairs(result.data) do
            if s.id ~= game.JobId and s.playing < s.maxPlayers then
                table.insert(servers, s.id)
            end
        end
    end
    if #servers > 0 then
        TeleportService:TeleportToPlaceInstance(game.PlaceId, servers[math.random(1, #servers)], lp)
    end
end)

-- ═══ CONFIGS TAB ═══
local autoLoadCard, autoLoadToggle = createCard(configsTab, "Auto Load", "auto loads when script starts", 1)
autoLoadToggle.TextColor3 = Color3.fromRGB(0, 255, 120)
autoLoadToggle.BackgroundColor3 = Color3.fromRGB(0, 60, 30)

-- ═══ TIMER ═══
local startTime = tick()
local timerRunning = true

-- Timer card di Configs
local timerCard = Instance.new("Frame")
timerCard.Size = UDim2.new(1, -4, 0, 64)
timerCard.BackgroundColor3 = Color3.fromRGB(22, 22, 32)
timerCard.BorderSizePixel = 0
timerCard.LayoutOrder = 2
timerCard.Parent = configsTab
Instance.new("UICorner", timerCard).CornerRadius = UDim.new(0, 8)

local timerTitle = Instance.new("TextLabel")
timerTitle.Text = "⏱ Auto Rejoin Timer"
timerTitle.Size = UDim2.new(1, -10, 0, 24)
timerTitle.Position = UDim2.new(0, 10, 0, 6)
timerTitle.BackgroundTransparency = 1
timerTitle.TextColor3 = Color3.fromRGB(220, 220, 255)
timerTitle.TextSize = 12
timerTitle.Font = Enum.Font.GothamBold
timerTitle.TextXAlignment = Enum.TextXAlignment.Left
timerTitle.Parent = timerCard

local timerDesc = Instance.new("TextLabel")
timerDesc.Name = "TimerDesc"
timerDesc.Text = "Auto rejoin dalam: 01:00"
timerDesc.Size = UDim2.new(1, -10, 0, 28)
timerDesc.Position = UDim2.new(0, 10, 0, 28)
timerDesc.BackgroundTransparency = 1
timerDesc.TextColor3 = Color3.fromRGB(0, 220, 255)
timerDesc.TextSize = 11
timerDesc.Font = Enum.Font.Gotham
timerDesc.TextXAlignment = Enum.TextXAlignment.Left
timerDesc.Parent = timerCard

-- Timer loop
RunService.Heartbeat:Connect(function()
    if not timerRunning then return end
    local elapsed = tick() - startTime
    local remaining = math.max(0, TIMER_DURATION - elapsed)
    local mins = math.floor(remaining / 60)
    local secs = math.floor(remaining % 60)
    local display = string.format("%02d:%02d", mins, secs)

    timerLabel.Text = display
    timerDesc.Text = "Auto rejoin dalam: " .. display

    -- Warna merah kalo tinggal 10 detik
    if remaining <= 10 then
        timerLabel.TextColor3 = Color3.fromRGB(255, 80, 80)
        timerDesc.TextColor3 = Color3.fromRGB(255, 80, 80)
    end

    if elapsed >= TIMER_DURATION then
        timerRunning = false
        TeleportService:Teleport(game.PlaceId, lp)
    end
end)
