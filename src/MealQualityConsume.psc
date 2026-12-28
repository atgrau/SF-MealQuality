Scriptname MealQualityConsume extends ActiveMagicEffect
{On the effect every food and drink item carries. Replaces the game's
ENV_PeriodicEffectScript, which always consumed the status potion.}

MealQualityQuest Property Manager Auto Const Mandatory
Potion Property StatusPotion Auto Const Mandatory
GlobalVariable Property Duration Auto Const Mandatory
MagicEffect Property TimerEffect Auto Const Mandatory
{Hidden effect of the status potion that lasts as long as the status}
bool Property IsFood = false Auto Const

; This effect lasts 1 second. When a save is loaded, the game can run it again
; for a recent meal that still has another effect active: that one comes with
; the time since the meal, and must not count as eating again.
float MaxElapsed = 2.0 Const

Event OnEffectStart(ObjectReference akTarget, Actor akCaster, MagicEffect akBaseEffect, float afMagnitude, float afDuration)
	if GetElapsedTime() > MaxElapsed
		return
	endif
	Actor target = akTarget as Actor
	if target == Game.GetPlayer() && Manager.IsRunning()
		Manager.Consume(target, StatusPotion, Duration, TimerEffect, IsFood)
	elseif target
		target.EquipItem(StatusPotion, abSilent = true)
	endif
EndEvent
