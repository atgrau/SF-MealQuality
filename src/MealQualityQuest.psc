Scriptname MealQualityQuest extends Quest
{Decides whether a food or drink item renews the Fed or Hydrated status.
Rule: eating never takes time away. A status with more time left than the new
item would give is kept; otherwise the new item replaces it.}

; Hidden effects that last as long as each status, Tier 1 to 3
MagicEffect[] Property FoodEffects Auto Const Mandatory
MagicEffect[] Property DrinkEffects Auto Const Mandatory

Struct Status
	Potion StatusPotion
	GlobalVariable Duration
	MagicEffect TimerEffect
	{Hidden effect of the status given last}
	ActiveMagicEffect Timer
	{That effect on the player (None when there is no status)}
	float Pending = 0.0
	{Duration of a status just given whose timer effect has not started yet}
	float PendingTime = 0.0
EndStruct

Status Food
Status Drink

; Duration changed for a moment by Repair. Kept here so that it is put back
; even if the game is saved in between.
GlobalVariable ChangedDuration
float OriginalDuration

float PendingSeconds = 10.0 Const
float HoldSeconds = 1.5 Const
int FirstRepairID = 1 Const
int SecondRepairID = 2 Const

Guard ConsumeGuard ProtectsFunctionLogic

Status Function GetStatus(bool abFood)
	if abFood
		if !Food
			Food = new Status
		endif
		return Food
	endif
	if !Drink
		Drink = new Status
	endif
	return Drink
EndFunction

Function Consume(Actor akPlayer, Potion akPotion, GlobalVariable akDuration, MagicEffect akTimerEffect, bool abFood)
	LockGuard ConsumeGuard
		float seconds = akDuration.GetValue()
		if seconds >= GetRemaining(abFood)
			Status current = GetStatus(abFood)
			current.StatusPotion = akPotion
			current.Duration = akDuration
			current.TimerEffect = akTimerEffect
			Give(akPlayer, current, seconds)
		endif
	EndLockGuard
EndFunction

Function Give(Actor akPlayer, Status akStatus, float afSeconds)
	akStatus.Pending = afSeconds
	akStatus.PendingTime = Utility.GetCurrentRealTime()
	akPlayer.EquipItem(akStatus.StatusPotion, abSilent = true)
EndFunction

float Function GetRemaining(bool abFood)
	Status current = GetStatus(abFood)
	float remaining = 0.0
	if current.Timer && current.Timer.IsBoundGameObjectAvailable()
		remaining = current.Timer.GetDuration() - current.Timer.GetElapsedTime()
	endif

	; Real time restarts with the game, so a negative age means an old session
	float age = Utility.GetCurrentRealTime() - current.PendingTime
	if current.Pending > remaining && age >= 0.0 && age < PendingSeconds
		remaining = current.Pending
	endif
	return remaining
EndFunction

Function TimerStarted(ActiveMagicEffect akTimer, bool abFood)
	Status current = GetStatus(abFood)
	if akTimer.GetBaseObject() == current.TimerEffect
		current.Timer = akTimer
		current.Pending = 0.0
	endif
	RegisterForRemoteEvent(Game.GetPlayer(), "OnPlayerLoadGame")
EndFunction

Function TimerFinished(ActiveMagicEffect akTimer, bool abFood)
	Status current = GetStatus(abFood)
	if current.Timer == akTimer
		current.Timer = None
	endif
EndFunction

; A shorter status stays hidden under the longer one that replaced it, and the
; game brings it back when a save is loaded. Applying the longer one again, with
; the time it had left, puts it back on top. Done twice in case the game has not
; finished restoring the effects the first time.
Event Actor.OnPlayerLoadGame(Actor akSender)
	RestoreDuration()
	StartTimer(3.0, FirstRepairID)
	StartTimer(8.0, SecondRepairID)
EndEvent

Event OnTimer(int aiTimerID)
	LockGuard ConsumeGuard
		Repair(Game.GetPlayer(), true)
		Repair(Game.GetPlayer(), false)
	EndLockGuard
EndEvent

Function Repair(Actor akPlayer, bool abFood)
	Status current = GetStatus(abFood)
	float remaining = GetRemaining(abFood)
	if !current.StatusPotion || remaining < 5.0 || !HasOtherStatus(akPlayer, current.TimerEffect, abFood)
		return
	endif

	OriginalDuration = current.Duration.GetValue()
	ChangedDuration = current.Duration
	current.Duration.SetValue(remaining)
	Give(akPlayer, current, remaining)
	int tries = 0
	while current.Pending > 0.0 && tries < 50
		Utility.Wait(0.1)
		tries += 1
	endwhile
	; The game can read the duration again just after the effect starts
	Utility.Wait(HoldSeconds)
	RestoreDuration()
EndFunction

Function RestoreDuration()
	if ChangedDuration
		ChangedDuration.SetValue(OriginalDuration)
		ChangedDuration = None
	endif
EndFunction

bool Function HasOtherStatus(Actor akPlayer, MagicEffect akCurrent, bool abFood)
	MagicEffect[] effects = DrinkEffects
	if abFood
		effects = FoodEffects
	endif
	int i = 0
	while i < effects.Length
		if effects[i] != akCurrent && akPlayer.HasMagicEffect(effects[i])
			return true
		endif
		i += 1
	endwhile
	return false
EndFunction
