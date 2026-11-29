import { appearance } from '@/src/constants/appearance';
import {
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  FlyerTemplate,
  QrPlacement,
} from "../flyer-template.types";


interface Props {
  template: FlyerTemplate;

  placement: QrPlacement;

  onChange:
    (
      placement:
        QrPlacement
    ) => void;
}


interface EditorSize {
  width: number;

  height: number;
}


const MIN_QR_SIZE =
  0.05;

const ABSOLUTE_MAX_QR_SIZE =
  0.9;

const BUTTON_STEP =
  0.025;


function clamp(
  value: number,
  min: number,
  max: number
) {
  return Math.max(
    min,
    Math.min(
      value,
      max
    )
  );
}


export default function QrPlacementEditor({
  template,
  placement,
  onChange,
}: Props) {
  const [
    editorSize,
    setEditorSize,
  ] =
    useState<EditorSize>({
      width: 0,
      height: 0,
    });


  const placementRef =
    useRef(
      placement
    );

  const dragStartRef =
    useRef(
      placement
    );

  const resizeStartRef =
    useRef(
      placement
    );


  useEffect(() => {
    placementRef.current =
      placement;
  }, [
    placement,
  ]);


  /*
   * =====================================================
   * MAXIMUM SIZE AT CURRENT LOCATION
   * =====================================================
   */

  function getMaximumSize(
    current:
      QrPlacement
  ) {
    if (
      editorSize.width <= 0 ||
      editorSize.height <= 0
    ) {
      return ABSOLUTE_MAX_QR_SIZE;
    }


    const maxByWidth =
      1 - current.x;


    const maxByHeight =
      (
        1 - current.y
      ) *
      editorSize.height /
      editorSize.width;


    return Math.max(
      MIN_QR_SIZE,

      Math.min(
        maxByWidth,
        maxByHeight,
        ABSOLUTE_MAX_QR_SIZE
      )
    );
  }


  /*
   * =====================================================
   * DRAG QR
   * =====================================================
   */

  const dragResponder =
    useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder:
            () => true,

          onMoveShouldSetPanResponder:
            () => true,


          onPanResponderGrant:
            () => {
              dragStartRef.current =
                placementRef.current;
            },


          onPanResponderMove:
            (
              _,
              gesture
            ) => {
              if (
                editorSize.width <= 0 ||
                editorSize.height <= 0
              ) {
                return;
              }


              const start =
                dragStartRef.current;


              const nextX =
                start.x +
                gesture.dx /
                  editorSize.width;


              const nextY =
                start.y +
                gesture.dy /
                  editorSize.height;


              const qrPixelSize =
                start.size *
                editorSize.width;


              const qrHeightFraction =
                qrPixelSize /
                editorSize.height;


              const clampedX =
                clamp(
                  nextX,
                  0,
                  1 -
                    start.size
                );


              const clampedY =
                clamp(
                  nextY,
                  0,
                  1 -
                    qrHeightFraction
                );


              onChange({
                ...start,

                x:
                  clampedX,

                y:
                  clampedY,
              });
            },
        }),

      [
        editorSize,
        onChange,
      ]
    );


  /*
   * =====================================================
   * DRAG RESIZE HANDLE
   * =====================================================
   */

  const resizeResponder =
    useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder:
            () => true,

          onMoveShouldSetPanResponder:
            () => true,


          onPanResponderGrant:
            () => {
              resizeStartRef.current =
                placementRef.current;
            },


          onPanResponderMove:
            (
              _,
              gesture
            ) => {
              if (
                editorSize.width <= 0 ||
                editorSize.height <= 0
              ) {
                return;
              }


              const start =
                resizeStartRef.current;


              /*
               * Allow vertical OR horizontal
               * movement to resize.
               *
               * Whichever movement is larger
               * controls the resize.
               */

              const horizontalDelta =
                gesture.dx /
                editorSize.width;


              const verticalDelta =
                gesture.dy /
                editorSize.width;


              const delta =
                Math.abs(
                  horizontalDelta
                ) >=
                Math.abs(
                  verticalDelta
                )
                  ? horizontalDelta
                  : verticalDelta;


              const maximum =
                getMaximumSize(
                  start
                );


              const nextSize =
                clamp(
                  start.size +
                    delta,

                  MIN_QR_SIZE,

                  maximum
                );


              onChange({
                ...start,

                size:
                  nextSize,
              });
            },
        }),

      [
        editorSize,
        onChange,
      ]
    );


  /*
   * =====================================================
   * +/- SIZE
   * =====================================================
   */

  function changeSize(
    delta: number
  ) {
    const current =
      placementRef.current;


    const maximum =
      getMaximumSize(
        current
      );


    const nextSize =
      clamp(
        current.size +
          delta,

        MIN_QR_SIZE,

        maximum
      );


    onChange({
      ...current,

      size:
        nextSize,
    });
  }


  const qrPixelSize =
    placement.size *
    editorSize.width;


  const percentage =
    Math.round(
      placement.size *
      100
    );


  return (
    <View>
      <Text
        style={
          styles.help
        }
      >
        Drag the QR box to position it.
        Drag the gold corner or use the
        size controls below.
      </Text>


      <View
        style={[
          styles.editor,

          {
            aspectRatio:
              template.imageWidth /
              template.imageHeight,
          },
        ]}

        onLayout={(
          event
        ) => {
          const {
            width,
            height,
          } =
            event.nativeEvent
              .layout;


          setEditorSize({
            width,
            height,
          });
        }}
      >
        <Image
          source={{
            uri:
              template.imageUri,
          }}

          resizeMode="stretch"

          style={
            styles.image
          }
        />


        {editorSize.width >
        0 ? (
          <View
            {...dragResponder.panHandlers}

            style={[
              styles.qrSelection,

              {
                left:
                  placement.x *
                  editorSize.width,

                top:
                  placement.y *
                  editorSize.height,

                width:
                  qrPixelSize,

                height:
                  qrPixelSize,
              },
            ]}
          >
            <View
              pointerEvents="none"

              style={
                styles.selectionInner
              }
            >
              <Text
                style={
                  styles.qrText
                }
              >
                NEW QR
              </Text>
            </View>


            <View
              {...resizeResponder.panHandlers}

              style={
                styles.resizeHandle
              }
            >
              <Text
                style={
                  styles.resizeHandleText
                }
              >
                ↘
              </Text>
            </View>
          </View>
        ) : null}
      </View>


      <View
        style={
          styles.sizePanel
        }
      >
        <Text
          style={
            styles.sizeLabel
          }
        >
          QR Size
        </Text>


        <View
          style={
            styles.sizeControls
          }
        >
          <Pressable
            onPress={() =>
              changeSize(
                -BUTTON_STEP
              )
            }

            style={
              styles.sizeButton
            }
          >
            <Text
              style={
                styles.sizeButtonText
              }
            >
              −
            </Text>
          </Pressable>


          <View
            style={
              styles.sizeValue
            }
          >
            <Text
              style={
                styles.sizeValueText
              }
            >
              {percentage}%
            </Text>
          </View>


          <Pressable
            onPress={() =>
              changeSize(
                BUTTON_STEP
              )
            }

            style={
              styles.sizeButton
            }
          >
            <Text
              style={
                styles.sizeButtonText
              }
            >
              +
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}


const styles =
  StyleSheet.create({
    help: {
      color:
        "#AEB9B1",

      fontSize: 12,

      lineHeight: 18,

      marginBottom: 12,
    },


    editor: {
      width:
        "100%",

      position:
        "relative",

      overflow:
        "hidden",

      backgroundColor:
        appearance.background,

      borderRadius: 12,

      borderWidth: 1,

      borderColor:
        appearance.border,
    },


    image: {
      position:
        "absolute",

      width:
        "100%",

      height:
        "100%",
    },


    qrSelection: {
      position:
        "absolute",

      borderWidth: 2,

      borderColor:
        "#F1C66A",

      backgroundColor:
        "rgba(255,255,255,0.84)",

      alignItems:
        "center",

      justifyContent:
        "center",
    },


    selectionInner: {
      width:
        "100%",

      height:
        "100%",

      alignItems:
        "center",

      justifyContent:
        "center",
    },


    qrText: {
      color:
        appearance.background,

      fontSize: 11,

      fontWeight:
        "900",

      textAlign:
        "center",
    },


    resizeHandle: {
      position:
        "absolute",

      right: -1,

      bottom: -1,

      width: 38,

      height: 38,

      borderTopLeftRadius: 10,

      backgroundColor:
        appearance.gold,

      borderWidth: 2,

      borderColor:
        appearance.background,

      alignItems:
        "center",

      justifyContent:
        "center",

      zIndex: 20,
    },


    resizeHandleText: {
      color:
        appearance.background,

      fontSize: 17,

      fontWeight:
        "900",
    },


    sizePanel: {
      marginTop: 14,

      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "space-between",

      backgroundColor:
        appearance.background,

      borderWidth: 1,

      borderColor:
        appearance.border,

      borderRadius: 12,

      padding: 11,
    },


    sizeLabel: {
      color:
        appearance.cream,

      fontSize: 13,

      fontWeight:
        "700",
    },


    sizeControls: {
      flexDirection:
        "row",

      alignItems:
        "center",

      gap: 8,
    },


    sizeButton: {
      width: 42,

      height: 38,

      borderRadius: 9,

      backgroundColor:
        appearance.gold,

      alignItems:
        "center",

      justifyContent:
        "center",
    },


    sizeButtonText: {
      color:
        appearance.background,

      fontSize: 23,

      lineHeight: 27,

      fontWeight:
        "900",
    },


    sizeValue: {
      minWidth: 58,

      height: 38,

      paddingHorizontal: 10,

      borderRadius: 9,

      borderWidth: 1,

      borderColor:
        appearance.border,

      alignItems:
        "center",

      justifyContent:
        "center",
    },


    sizeValueText: {
      color:
        appearance.cream,

      fontSize: 12,

      fontWeight:
        "800",
    },
  });