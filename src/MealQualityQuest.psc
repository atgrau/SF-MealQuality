Scriptname MealQualityQuest extends Quest
{Decides whether a food or drink item renews the Fed or Hydrated status.
Rule: eating never takes time away. A status with more time left than the new
item would give is kept; otherwise the new item replaces it.}

; The timer effect of the current status (None when not fed / not hydrated)
ActiveMagicEffect FoodTimer
ActiveMagicEffect DrinkTimer

; A status that was just given but whose timer effect has not started yet
float FoodPending = 0.0
float DrinkPending = 0.0
float FoodPendingTime = 0.0
float DrinkPendingTime = 0.0

float PendingSeconds = 10.0 Const

Guard ConsumeGuard ProtectsFunctionLogic

Function Consume(Actor akPlayer, Potion akPotion, float afDuration, bool abFood)
	LockGuard ConsumeGuard
		if afDuration >= GetRemaining(abFood)
			if abFood
				FoodPending = afDuration
				FoodPendingTime = Utility.GetCurrentRealTime()
			else
				DrinkPending = afDuration
				DrinkPendingTime = Utility.GetCurrentRealTime()
			endif
			akPlayer.EquipItem(akPotion, abSilent = true)
		endif
	EndLockGuard
EndFunction

float Function GetRemaining(bool abFood)
	ActiveMagicEffect timer = DrinkTimer
	float pending = DrinkPending
	float pendingTime = DrinkPendingTime
	if abFood
		timer = FoodTimer
		pending = FoodPending
		pendingTime = FoodPendingTime
	endif

	float remaining = 0.0
	if timer && timer.IsBoundGameObjectAvailable()
		remaining = timer.GetDuration() - timer.GetElapsedTime()
	endif

	; Real time restarts with the game, so a negative age means an old session
	float age = Utility.GetCurrentRealTime() - pendingTime
	if pending > remaining && age >= 0.0 && age < PendingSeconds
		remaining = pending
	endif
	return remaining
EndFunction

Function TimerStarted(ActiveMagicEffect akTimer, bool abFood)
	if abFood
		FoodTimer = akTimer
		FoodPending = 0.0
	else
		DrinkTimer = akTimer
		DrinkPending = 0.0
	endif
EndFunction

Function TimerFinished(ActiveMagicEffect akTimer, bool abFood)
	if abFood && FoodTimer == akTimer
		FoodTimer = None
	elseif !abFood && DrinkTimer == akTimer
		DrinkTimer = None
	endif
EndFunction
